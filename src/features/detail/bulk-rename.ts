import { flatten, joinPath, type FileNode } from './file-tree'

export interface RenameOptions {
  search: string; replace: string
  regex: boolean; matchAll: boolean; caseSensitive: boolean
  part: 'both' | 'name' | 'extension'
  files: boolean; folders: boolean
  /** first value of the $d counter */
  start: number
}
export interface Rename { node: FileNode; name: string }
export interface RenameRequest { folder: boolean; oldPath: string; newPath: string; /** indexes of the files it moves */ files: number[] }

/** Throws SyntaxError when the regular expression is invalid. */
export function searchPattern(o: RenameOptions): RegExp {
  const source = o.regex ? o.search : o.search.replace(/[/\-\\^$*+?.()|[\]{}]/g, '\\$&')
  return new RegExp(source, (o.matchAll ? 'g' : '') + (o.caseSensitive ? '' : 'i'))
}

/** Expands $0-$n and $name groups and the $d…$dddddddd counter; \$ is a literal dollar. */
function expand(template: string, groups: (string | undefined)[], named: Record<string, string | undefined>, counter: number) {
  const names = Object.keys(named).sort((a, b) => b.length - a.length)
  const token = new RegExp(`\\\\\\$|\\$(?:${[...names, '\\d+', 'd{1,8}'].map((x) => `(?:${x})`).join('|')})?`, 'g')
  return template.replace(token, (match) => {
    if (match === '\\$') return '$'
    const key = match.slice(1)
    if (!key) return ''
    if (names.includes(key)) return named[key] ?? ''
    if (key[0] === 'd') return String(counter).padStart(key.length, '0')
    // "$12" with fewer than 12 groups is "$1" followed by "2".
    for (let length = key.length; length > 0; length--)
      if (Number(key.slice(0, length)) < groups.length) return (groups[Number(key.slice(0, length))] ?? '') + key.slice(length)
    return key
  })
}

/** New names for the matching nodes, in the given order (the counter follows it). */
export function previewRenames(nodes: FileNode[], o: RenameOptions): Rename[] {
  if (!o.search) return []
  const pattern = searchPattern(o)
  const out: Rename[] = []
  let counter = o.start
  for (const node of nodes) {
    if (!(node.isFolder ? o.folders : o.files)) continue
    const dot = node.name.lastIndexOf('.')
    const split = dot < 0 ? node.name.length : dot
    const [from, to] = o.part === 'name' ? [0, split] : o.part === 'extension' ? [split, node.name.length] : [0, node.name.length]
    const target = node.name.slice(from, to)
    pattern.lastIndex = 0
    if (!pattern.test(target)) continue
    pattern.lastIndex = 0
    const replaced = target.replace(pattern, (...args) => {
      const named = typeof args.at(-1) === 'object' ? args.pop() : {}
      return expand(o.replace, args.slice(0, -2), named, counter)
    })
    out.push({ node, name: node.name.slice(0, from) + replaced + node.name.slice(to) })
    counter++
  }
  return out
}

/** Why a rename cannot be done: another item ends up with the same name, or items trade names in a circle. */
export type Conflict = 'taken' | 'cycle'
export interface RenamePlan {
  /** Requests of one step are independent; each step needs the previous one to be applied. */
  steps: RenameRequest[][]
  /** by current path */
  conflicts: Map<string, Conflict>
}

/** Every folder above a path, nearest first. */
function* parents(path: string) {
  for (let at = path.lastIndexOf('/'); at > 0; at = path.lastIndexOf('/', at - 1)) yield path.slice(0, at)
}

/**
 * Orders requests so that every destination is free when it is used, because qBittorrent refuses
 * a name still in use. Whatever is left over waits for itself.
 */
function schedule(requests: RenameRequest[]): { steps: RenameRequest[][]; stuck: RenameRequest[] } {
  const at = new Map(requests.map((r) => [r.oldPath, r]))
  const below = new Map<string, RenameRequest[]>()
  for (const r of requests)
    for (const parent of parents(r.oldPath)) below.set(parent, [...(below.get(parent) ?? []), r])

  const waiting = new Map<RenameRequest, number>()
  const unblocks = new Map<RenameRequest, RenameRequest[]>()
  for (const r of requests) {
    const blockers = [at.get(r.newPath), ...[...parents(r.newPath)].map((p) => at.get(p)), ...(below.get(r.newPath) ?? [])]
      .filter((b): b is RenameRequest => !!b && b !== r)
    waiting.set(r, blockers.length)
    for (const b of blockers) unblocks.set(b, [...(unblocks.get(b) ?? []), r])
  }
  const steps: RenameRequest[][] = []
  for (let step = requests.filter((r) => !waiting.get(r)); step.length;) {
    steps.push(step)
    const free: RenameRequest[] = []
    for (const r of step)
      for (const next of unblocks.get(r) ?? []) {
        waiting.set(next, waiting.get(next)! - 1)
        if (!waiting.get(next)) free.push(next)
      }
    step = free
  }
  return { steps, stuck: requests.filter((r) => waiting.get(r)) }
}

/**
 * Turns renames into requests. qBittorrent renames asynchronously, so a file must not be touched twice:
 * a folder whose content also changes is moved file by file, straight to the final paths.
 */
export function planRenames(root: FileNode, renames: Rename[]): RenamePlan {
  const names = new Map(renames.filter((r) => r.name !== r.node.name).map((r) => [r.node.path, r.name]))
  const touched = new Set<string>()
  for (const path of names.keys()) for (const parent of parents(path)) touched.add(parent)

  const requests: RenameRequest[] = []
  const owners = new Map<string, string>()
  const conflicts = new Map<string, Conflict>()
  const claim = (target: string, path: string) => {
    const owner = owners.get(target)
    if (owner !== undefined) conflicts.set(path, 'taken').set(owner, 'taken')
    owners.set(target, path)
  }
  const visit = (node: FileNode, parent: string, covered: boolean) => {
    for (const child of node.children) {
      const target = joinPath(parent, names.get(child.path) ?? child.name)
      claim(target, child.path)
      const whole = !child.isFolder || !touched.has(child.path)
      if (!covered && whole && target !== child.path)
        requests.push({ folder: child.isFolder, oldPath: child.path, newPath: target, files: child.files })
      visit(child, target, covered || (whole && target !== child.path))
    }
  }
  visit(root, '', false)
  const { steps, stuck } = schedule(requests)
  // A file may move only because of its folder: blame what was actually renamed.
  for (const r of stuck)
    for (const path of [r.oldPath, ...parents(r.oldPath)])
      if (names.has(path) && !conflicts.has(path)) conflicts.set(path, 'cycle')
  return { steps, conflicts }
}

/** Identifies a node across renames, which change its path. */
export const nodeKey = (node: FileNode) => `${node.depth}/${node.files.reduce((a, b) => Math.min(a, b))}`

export const allNodes = (root: FileNode) => flatten(root)
