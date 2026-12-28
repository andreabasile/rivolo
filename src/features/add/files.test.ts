import { expect, it } from 'vitest'
import { buildTree, commonPriority, fileIndexes, visibleRows } from './files'

it('builds a sorted tree and reads priorities from it', () => {
  const tree = buildTree([{ path: 'a/file 10', length: 1 }, { path: 'a/file 2', length: 2 }, { path: 'a/z/deep', length: 4 }])
  const names = (closed: string[] = [], filter = '') => visibleRows(tree, new Set(closed), filter).map((node) => node.name)
  expect(names()).toEqual(['a', 'z', 'deep', 'file 2', 'file 10'])
  expect(names(['a/z'])).toEqual(['a', 'z', 'file 2', 'file 10'])
  expect(names(['a'], 'DEEP')).toEqual(['deep'])
  expect(tree[0]!.size).toBe(7)
  expect(fileIndexes(tree[0]!)).toEqual([2, 1, 0])
  expect(commonPriority([0, 1], [1, 1, 0])).toBe(1)
  expect(commonPriority([0, 2], [1, 1, 0])).toBe(-1)
})
