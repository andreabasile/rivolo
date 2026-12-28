import { beforeEach, expect, it, vi } from 'vitest'
import { ApiError } from '@/lib/api'
import { moveItem, type FeedNode } from './feeds'
import { clearEpisodes, type Rule } from './rules'

/** A tiny qBittorrent: feeds and folders by path, rules by name. */
const server = vi.hoisted(() => ({
  folders: new Set<string>(), feeds: new Set<string>(), rules: {} as Record<string, any>,
  before: (_path: string, _count: number) => {}, writes: 0,
}))
vi.mock('@/lib/api', () => {
  class ApiError extends Error {
    constructor(public status: number, message: string) { super(message) }
  }
  const items = () => {
    const root: any = {}
    const at = (path: string) => path.split('\\').reduce((o, name) => (o[name] ??= {}), root)
    server.folders.forEach(at)
    server.feeds.forEach((path) => Object.assign(at(path), { uid: path, url: path }))
    return root
  }
  return {
    ApiError,
    get: async (path: string) => structuredClone(path === 'rss/rules' ? server.rules : items()),
    post: async (path: string, p: any) => {
      server.before(path, ++server.writes)
      if (path === 'rss/addFolder') {
        if (server.folders.has(p.path)) throw new ApiError(409, 'exists')
        server.folders.add(p.path)
      } else if (path === 'rss/moveItem') {
        server.feeds.delete(p.itemPath)
        server.feeds.add(p.destPath)
      } else if (path === 'rss/removeItem') {
        for (const set of [server.folders, server.feeds]) for (const x of set) if (x === p.path || x.startsWith(p.path + '\\')) set.delete(x)
      } else if (path === 'rss/setRule') {
        const next = JSON.parse(p.ruleDef), old = server.rules[p.ruleName]
        // Like operator== in rss_autodownloadrule.cpp, which skips the episode list.
        const key = (r: any) => JSON.stringify({ ...r, previouslyMatchedEpisodes: 0 })
        if (key(next) !== key(old)) server.rules[p.ruleName] = next
      }
    },
  }
})

const A: FeedNode = { path: 'A', name: 'A', depth: 0, unread: 0 }
beforeEach(() => {
  server.folders = new Set(['A', 'A\\Deep'])
  server.feeds = new Set(['A\\one', 'A\\Deep\\two', 'A\\three'])
  server.before = () => {}
  server.writes = 0
})
const moved = ['B\\Deep\\two', 'B\\one', 'B\\three']

it('moves a feed that another client adds during the move instead of deleting it', async () => {
  let added = false
  server.before = (path) => {
    if (path !== 'rss/moveItem' || added) return
    added = true
    server.feeds.add('A\\late')
  }
  await moveItem(A, 'B')
  expect([...server.feeds].sort()).toEqual(['B\\Deep\\two', 'B\\late', 'B\\one', 'B\\three'])
  expect([...server.folders].sort()).toEqual(['B', 'B\\Deep'])
})

it('never removes a folder that keeps receiving feeds', async () => {
  let n = 0
  server.before = (path) => { if (path === 'rss/moveItem') server.feeds.add(`A\\late${n++}`) }
  await expect(moveItem(A, 'B')).rejects.toBeInstanceOf(ApiError)
  expect(server.folders.has('A')).toBe(true)
  expect(server.feeds.size).toBe(3 + n)
})

it('resumes after a failure at any step without losing feeds', async () => {
  for (let step = 1; step <= 6; step++) {
    server.folders = new Set(['A', 'A\\Deep'])
    server.feeds = new Set(['A\\one', 'A\\Deep\\two', 'A\\three'])
    server.writes = 0
    server.before = (_path, count) => { if (count === step) throw new TypeError('offline') }
    await expect(moveItem(A, 'B')).rejects.toBeInstanceOf(ApiError)
    expect(server.feeds.size).toBe(3)
    server.before = () => {}
    await moveItem(A, 'B')
    expect([...server.feeds].sort()).toEqual(moved)
    expect([...server.folders].sort()).toEqual(['B', 'B\\Deep'])
  }
})

it('clears episodes in one write, so a failure cannot leave the rule changed', async () => {
  for (const lastMatch of ['20 Dec 2026 10:00:00 +0000', '']) {
    const rule = { enabled: true, priority: 2, previouslyMatchedEpisodes: ['1x1'], lastMatch, torrentParams: {} } as unknown as Rule
    server.rules = { R: rule }
    server.writes = 0
    server.before = (_path, count) => { if (count === 2) throw new TypeError('offline') }
    await clearEpisodes('R')
    expect(server.rules.R).toMatchObject({ enabled: true, priority: 2, previouslyMatchedEpisodes: [] })
    // Clearing again must work as well.
    server.rules.R.previouslyMatchedEpisodes = ['1x2']
    server.writes = 0
    await clearEpisodes('R')
    expect(server.rules.R.previouslyMatchedEpisodes).toEqual([])
  }
})
