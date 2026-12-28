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
export interface RenameRequest { folder: boolean; oldPath: string; newPath: string }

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

/**
 * Turns renames into requests. qBittorrent renames asynchronously, so a file must not be touched twice:
 * a folder whose content also changes is moved file by file, straight to the final paths.
 */
export function planRenames(root: FileNode, renames: Rename[]): { requests: RenameRequest[]; conflicts: Set<string> } {
  const names = new Map(renames.filter((r) => r.name !== r.node.name).map((r) => [r.node.path, r.name]))
  const touched = new Set<string>()
  for (const path of names.keys())
    for (let at = path.lastIndexOf('/'); at > 0; at = path.lastIndexOf('/', at - 1)) touched.add(path.slice(0, at))

  const requests: RenameRequest[] = []
  const owners = new Map<string, string>()
  const conflicts = new Set<string>()
  const claim = (target: string, path: string) => {
    const owner = owners.get(target)
    if (owner !== undefined) conflicts.add(path).add(owner)
    owners.set(target, path)
  }
  const visit = (node: FileNode, parent: string, covered: boolean) => {
    for (const child of node.children) {
      const target = joinPath(parent, names.get(child.path) ?? child.name)
      claim(target, child.path)
      const whole = !child.isFolder || !touched.has(child.path)
      if (!covered && whole && target !== child.path)
        requests.push({ folder: child.isFolder, oldPath: child.path, newPath: target })
      visit(child, target, covered || (whole && target !== child.path))
    }
  }
  visit(root, '', false)
  return { requests, conflicts }
}

/** Identifies a node across renames, which change its path. */
export const nodeKey = (node: FileNode) => `${node.depth}/${node.files.reduce((a, b) => Math.min(a, b))}`

export const allNodes = (root: FileNode) => flatten(root)
