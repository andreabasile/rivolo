export interface TorrentFile {
  index: number; name: string; size: number; progress: number; priority: number; availability: number
}
export const MIXED = -1

export interface FileNode {
  path: string; name: string; depth: number
  /** Empty for files. */
  children: FileNode[]
  isFolder: boolean
  /** Indexes of the file itself or of every file below the folder. */
  files: number[]
  size: number; remaining: number; progress: number; availability: number
  /** 0, 1, 6, 7, or MIXED */
  priority: number
}

export type FileSort = 'name' | 'size' | 'progress' | 'remaining' | 'priority' | 'availability'
const natural = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })

export const fileName = (path: string) => path.slice(path.lastIndexOf('/') + 1)
export const parentPath = (path: string) => path.slice(0, Math.max(0, path.lastIndexOf('/')))
export const joinPath = (parent: string, name: string) => (parent ? `${parent}/${name}` : name)

export function compareNodes(key: FileSort, desc: boolean) {
  return (a: FileNode, b: FileNode) => {
    const byKey = key === 'name' ? 0 : a[key] - b[key]
    if (byKey) return desc ? -byKey : byKey
    const byName = Number(b.isFolder) - Number(a.isFolder) || natural.compare(a.name, b.name)
    return key === 'name' && desc && a.isFolder === b.isFolder ? -byName : byName
  }
}

const folder = (path: string, depth: number): FileNode => ({
  path, name: fileName(path), depth, children: [], isFolder: true, files: [], size: 0, remaining: 0, progress: 0, availability: 0, priority: MIXED,
})

export const fileNode = (f: TorrentFile, depth: number): FileNode => ({
  path: f.name, name: fileName(f.name), depth, children: [], isFolder: false, files: [f.index], size: f.size,
  remaining: f.priority === 0 ? 0 : f.size * (1 - f.progress), progress: f.progress, availability: f.availability, priority: f.priority,
})

/** Builds the folder tree. Folder progress and availability only count wanted files, like the desktop app. */
export function buildTree(files: TorrentFile[]): FileNode {
  const root = folder('', -1)
  const folders = new Map([['', root]])
  function folderAt(path: string): FileNode {
    const known = folders.get(path)
    if (known) return known
    const parent = folderAt(parentPath(path))
    const node = folder(path, parent.depth + 1)
    folders.set(path, node)
    parent.children.push(node)
    return node
  }
  for (const f of files) {
    const parent = folderAt(parentPath(f.name))
    parent.children.push(fileNode(f, parent.depth + 1))
  }

  // Children are always created after their parent, so the reverse order is bottom-up.
  for (const node of [...folders.values()].reverse()) {
    let wanted = 0, done = 0, available = 0
    node.priority = node.children[0]?.priority ?? MIXED
    for (const child of node.children) {
      for (const index of child.files) node.files.push(index)
      node.size += child.size
      node.remaining += child.remaining
      if (child.priority !== node.priority) node.priority = MIXED
      if (child.priority === 0) continue
      wanted += child.size
      done += child.progress * child.size
      available += child.availability * child.size
    }
    node.progress = wanted ? done / wanted : node.children.every((c) => c.progress >= 1) ? 1 : 0
    node.availability = wanted ? available / wanted : 0
  }
  return root
}

/** Depth-first list of the nodes to show; `expanded` null means everything. */
export function flatten(root: FileNode, expanded: Set<string> | null, compare = compareNodes('name', false)): FileNode[] {
  const out: FileNode[] = []
  const visit = (node: FileNode) => {
    for (const child of [...node.children].sort(compare)) {
      out.push(child)
      if (child.isFolder && (!expanded || expanded.has(child.path))) visit(child)
    }
  }
  visit(root)
  return out
}

/** Folders to open at first: a chain of folders that are alone in their parent. */
export function initiallyExpanded(root: FileNode): Set<string> {
  const open = new Set<string>()
  for (let node = root; node.children.length === 1 && node.children[0]!.isFolder;) {
    node = node.children[0]!
    open.add(node.path)
  }
  return open
}

/** Cuts the middle, because names in a pack often differ only at the end. */
export const elide = (name: string, max: number) =>
  name.length <= max ? name : `${name.slice(0, Math.ceil(max * 0.55))}…${name.slice(-Math.floor(max * 0.45))}`

/** Every word must appear in the path. */
export function matchesFilter(path: string, query: string) {
  const text = path.toLowerCase()
  return query.toLowerCase().split(/\s+/).every((word) => text.includes(word))
}
