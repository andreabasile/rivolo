import { expect, it } from 'vitest'
import { allNodes, planRenames, type RenameRequest } from './bulk-rename'
import { buildTree } from './file-tree'
import { runRenames } from './rename-run'

/** Behaves like qBittorrent: refuses names in use and applies renames a little later. */
function fakeServer(names: string[], refuse = '') {
  const files = [...names]
  let queue: (() => void)[] = []
  return {
    files,
    send: async ({ folder, oldPath, newPath }: RenameRequest) => {
      if (oldPath === refuse || files.some((f) => f === newPath || (folder && f.startsWith(`${newPath}/`)))) return 'in use'
      queue.push(() => files.forEach((f, i) => {
        if (f === oldPath) files[i] = newPath
        else if (folder && f.startsWith(`${oldPath}/`)) files[i] = newPath + f.slice(oldPath.length)
      }))
      return ''
    },
    paths: async (indexes: number[]) => indexes.map((i) => files[i]!),
    sleep: async () => {
      queue.forEach((apply) => apply())
      queue = []
    },
  }
}
const plan = (names: string[], renames: Record<string, string>) => {
  const root = buildTree(names.map((name, index) => ({ index, name, size: 1, progress: 1, priority: 1, availability: 1 })))
  return planRenames(root, allNodes(root).filter((n) => renames[n.path]).map((node) => ({ node, name: renames[node.path]! })))
}

it('renumbers a chain of files without a clash', async () => {
  const names = ['d/1', 'd/2', 'd/3']
  const { steps, conflicts } = plan(names, { 'd/1': '2', 'd/2': '3', 'd/3': '4' })
  expect(conflicts.size).toBe(0)
  const server = fakeServer(names)
  const result = await runRenames(steps, server)
  expect(server.files).toEqual(['d/2', 'd/3', 'd/4'])
  expect(result.failed).toEqual([])
  expect(result.renamed).toHaveLength(3)
})

it('renumbers folders, also when their files change', async () => {
  const names = ['s/1/a', 's/2/a', 's/3/a']
  for (const extra of [{}, { 's/2/a': 'b' }] as Record<string, string>[]) {
    const server = fakeServer(names)
    await runRenames(plan(names, { 's/1': '2', 's/2': '3', 's/3': '4', ...extra }).steps, server)
    expect(server.files).toEqual(['s/2/a', extra['s/2/a'] ? 's/3/b' : 's/3/a', 's/4/a'])
  }
})

it('handles a very long chain', () => {
  const names = Array.from({ length: 5000 }, (_, i) => `d/${i}`)
  const { steps } = plan(names, Object.fromEntries(names.map((n, i) => [n, String(i + 1)])))
  expect(steps).toHaveLength(5000)
})

it('reports cycles and names used outside the renamed items', () => {
  expect(plan(['a', 'b', 'c'], { a: 'b', b: 'a' }).conflicts).toEqual(new Map([['a', 'cycle'], ['b', 'cycle']]))
  expect(plan(['a', 'b'], { a: 'b' }).conflicts).toEqual(new Map([['b', 'taken'], ['a', 'taken']]))
  // The files trade places only through their folders.
  expect(plan(['p/x', 'q/x'], { p: 'q', q: 'p' }).conflicts).toEqual(new Map([['p', 'cycle'], ['q', 'cycle']]))
})

it('stops at the first failing step and tells what was done', async () => {
  const names = ['1', '2', '3']
  const server = fakeServer(names, '2')
  const result = await runRenames(plan(names, { 1: '2', 2: '3', 3: '4' }).steps, server)
  expect(server.files).toEqual(['1', '2', '4'])
  expect(result.renamed.map((r) => r.oldPath)).toEqual(['3'])
  expect(result.failed.map((r) => [r.oldPath, r.reason])).toEqual([['2', 'in use'], ['1', '']])
})
