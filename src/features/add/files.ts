/** qBittorrent's file priorities. */
export const priorities = { skip: 0, normal: 1, high: 6, maximum: 7 } as const
const MIXED = -1

export interface FileNode { path: string; name: string; depth: number; size: number; /** file index; -1 for folders */ index: number; children: FileNode[] }

export function buildTree(files: { path: string; length: number }[]): FileNode[] {
  const root: FileNode[] = []
  const folders = new Map<string, FileNode>()
  files.forEach((file, index) => {
    const parts = file.path.split('/')
    let level = root
    parts.forEach((name, depth) => {
      const path = parts.slice(0, depth + 1).join('/')
      if (depth === parts.length - 1) return void level.push({ path, name, depth, size: file.length, index, children: [] })
      let folder = folders.get(path)
      if (!folder) {
        folder = { path, name, depth, size: 0, index: -1, children: [] }
        folders.set(path, folder)
        level.push(folder)
      }
      folder.size += file.length
      level = folder.children
    })
  })
  const order = (nodes: FileNode[]) => {
    nodes.sort((a, b) => Number(a.index >= 0) - Number(b.index >= 0) || a.name.localeCompare(b.name, undefined, { numeric: true }))
    nodes.forEach((node) => order(node.children))
  }
  order(root)
  return root
}

export const fileIndexes = (node: FileNode): number[] => (node.index >= 0 ? [node.index] : node.children.flatMap(fileIndexes))

/** The priority shared by these files, or -1 when they differ. */
export const commonPriority = (indexes: number[], prio: number[]) =>
  indexes.every((i) => prio[i] === prio[indexes[0]!]) ? (prio[indexes[0]!] ?? MIXED) : MIXED

/** Visible rows, depth first. A filter flattens the tree to the matching files. */
export function visibleRows(tree: FileNode[], closed: Set<string>, filter: string): FileNode[] {
  const query = filter.trim().toLowerCase()
  const walk = (nodes: FileNode[]): FileNode[] => nodes.flatMap((node) => {
    if (query) return node.index >= 0 ? (node.path.toLowerCase().includes(query) ? [node] : []) : walk(node.children)
    return closed.has(node.path) ? [node] : [node, ...walk(node.children)]
  })
  return walk(tree)
}
