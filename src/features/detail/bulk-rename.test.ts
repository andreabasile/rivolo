import { expect, it } from 'vitest'
import { allNodes, nodeKey, planRenames, previewRenames, type RenameOptions } from './bulk-rename'
import { buildTree } from './file-tree'

const tree = (...names: string[]) =>
  buildTree(names.map((name, index) => ({ index, name, size: 1, progress: 0, priority: 1, availability: 1 })))
const options = (o: Partial<RenameOptions>): RenameOptions =>
  ({ search: '', replace: '', regex: false, matchAll: false, caseSensitive: false, part: 'both', files: true, folders: false, start: 0, ...o })
const names = (root: ReturnType<typeof tree>, o: Partial<RenameOptions>) => previewRenames(allNodes(root), options(o)).map((r) => r.name)

it('replaces plain text, first or every match, on the chosen part', () => {
  const root = tree('a.a.TXT')
  expect(names(root, { search: 'A', replace: 'x' })).toEqual(['x.a.TXT'])
  expect(names(root, { search: 'A', replace: 'x', matchAll: true })).toEqual(['x.x.TXT'])
  expect(names(root, { search: 'A', caseSensitive: true })).toEqual([])
  expect(names(root, { search: '.', replace: '_', part: 'name', matchAll: true })).toEqual(['a_a.TXT'])
  expect(names(root, { search: 'txt', replace: 'md', part: 'extension' })).toEqual(['a.a.md'])
  expect(names(root, { search: '' })).toEqual([])
})

it('expands groups, counters and escapes', () => {
  const root = tree('Show E1.mkv', 'Show E2.mkv')
  expect(names(root, { regex: true, search: '^(\\w+) E(?<ep>\\d)', replace: '$1 $ddd-$ep \\$5 $', start: 9 })).toEqual(['Show 009-1 $5 .mkv', 'Show 010-2 $5 .mkv'])
  expect(names(root, { regex: true, search: 'E(\\d)', replace: '$12' })).toEqual(['Show 12.mkv', 'Show 22.mkv'])
  expect(() => names(root, { regex: true, search: '(' })).toThrow(SyntaxError)
})

it('renames each file at most once when folders change too', () => {
  const root = tree('old/keep/x.txt', 'old/old 1.txt')
  const all = planRenames(root, previewRenames(allNodes(root), options({ search: 'old', replace: 'new', folders: true })))
  expect(all.steps.flat()).toEqual([
    { folder: true, oldPath: 'old/keep', newPath: 'new/keep', files: [0] },
    { folder: false, oldPath: 'old/old 1.txt', newPath: 'new/new 1.txt', files: [1] },
  ])
  const onlyFolder = planRenames(root, previewRenames(allNodes(root), options({ search: 'old', replace: 'new', folders: true, files: false })))
  expect(onlyFolder.steps).toEqual([[{ folder: true, oldPath: 'old', newPath: 'new', files: [0, 1] }]])
})

it('reports names that would collide', () => {
  const root = tree('d/a1.txt', 'd/a2.txt', 'd/b.txt')
  const { conflicts } = planRenames(root, previewRenames(allNodes(root), options({ regex: true, search: 'a\\d', replace: 'b' })))
  expect([...conflicts.keys()].sort()).toEqual(['d/a1.txt', 'd/a2.txt', 'd/b.txt'])
})

it('recognises nodes after a rename', () => {
  const keys = (root: ReturnType<typeof tree>) => allNodes(root).map(nodeKey)
  expect(keys(tree('a/x/1', 'a/2'))).toEqual(keys(tree('b/x/1', 'b/2')))
  expect(new Set(keys(tree('a/x/1', 'a/2'))).size).toBe(4)
})
