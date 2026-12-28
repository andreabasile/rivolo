import { expect, it } from 'vitest'
import { flatten, isInside, listEntries, parentPath, type Feed, type FeedTree } from './feeds'

const feed = (uid: string, ...articles: [string, string, boolean][]): Feed => ({
  uid, url: `http://${uid}`, title: uid, isLoading: false, hasError: false,
  articles: articles.map(([id, date, isRead]) => ({ id, date, isRead })),
})
const tree: FeedTree = {
  zeta: feed('z', ['1', '19 Dec 2026 12:00:00 +0000', false]),
  News: { uid: feed('u', ['2', '20 Dec 2026 12:00:00 +0000', true], ['3', '', false]), Deep: { a: feed('a', ['4', '21 Dec 2026 12:00:00 +0000', false]) } },
  Newsletter: feed('n', ['5', '18 Dec 2026 12:00:00 +0000', false]),
}

it('flattens folders first and adds up unread counts', () => {
  expect(flatten(tree).map((n) => [n.path, n.depth, n.unread, !!n.feed])).toEqual([
    ['News', 0, 2, false], ['News\\Deep', 1, 1, false], ['News\\Deep\\a', 2, 1, true], ['News\\uid', 1, 1, true],
    ['Newsletter', 0, 1, true], ['zeta', 0, 1, true],
  ])
})

it('lists the articles of a folder without its namesakes, newest first', () => {
  const all = flatten(tree)
  expect(listEntries(all, all[0]!).map((e) => e.article.id)).toEqual(['4', '2', '3'])
  expect(listEntries(all, null)).toHaveLength(5)
})

it('handles backslash paths', () => {
  expect(parentPath('a\\b\\c')).toBe('a\\b')
  expect(parentPath('a')).toBe('')
  expect(isInside('ab', 'a')).toBe(false)
})
