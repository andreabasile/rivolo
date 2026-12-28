import { expect, it } from 'vitest'
import { MIXED, buildTree, compareNodes, elide, flatten, initiallyExpanded, matchesFilter, type TorrentFile } from './file-tree'

const file = (index: number, name: string, extra: Partial<TorrentFile> = {}): TorrentFile =>
  ({ index, name, size: 100, progress: 0, priority: 1, availability: 1, ...extra })

it('builds folders with totals over wanted files', () => {
  const root = buildTree([
    file(0, 'pack/b10.txt', { progress: 1 }),
    file(1, 'pack/b2.txt', { priority: 0, progress: 0 }),
    file(2, 'pack/deep/er/a.txt', { size: 300, progress: 0.5, priority: 7 }),
  ])
  const pack = root.children[0]!
  expect(pack).toMatchObject({ path: 'pack', depth: 0, size: 500, remaining: 150, priority: MIXED, progress: 250 / 400 })
  expect([...pack.files].sort()).toEqual([0, 1, 2])
  expect(flatten(root).map((n) => n.path)).toEqual(['pack', 'pack/deep', 'pack/deep/er', 'pack/deep/er/a.txt', 'pack/b2.txt', 'pack/b10.txt'])
  expect(flatten(root, (path) => path === 'pack').map((n) => n.name)).toEqual(['pack', 'deep', 'b2.txt', 'b10.txt'])
  expect(flatten(root, (path) => path === 'pack', compareNodes('size', false)).map((n) => n.name)).toEqual(['pack', 'b2.txt', 'b10.txt', 'deep'])
  expect([...initiallyExpanded(root)]).toEqual(['pack'])
})

it('handles 20000 files quickly', () => {
  const files = Array.from({ length: 20000 }, (_, i) => file(i, `root/dir ${i % 200}/file ${i}.bin`))
  const start = performance.now()
  expect(flatten(buildTree(files))).toHaveLength(20201)
  expect(performance.now() - start).toBeLessThan(1000)
})

it('shortens names in the middle', () => {
  expect(elide('short.mkv', 20)).toBe('short.mkv')
  expect(elide('A long show name S01E01.mkv', 20)).toBe('A long show…01E01.mkv')
})

it('filters on every word', () => {
  expect(matchesFilter('Show/S01/Episode 2.mkv', 's01 MKV')).toBe(true)
  expect(matchesFilter('Show/S01/Episode 2.mkv', 's02')).toBe(false)
})
