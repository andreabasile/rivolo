import { expect, it } from 'vitest'
import type { Torrent } from '@/lib/types'
import { categoryTree, countTorrents, filterTorrents, groupTrackers, noFilters, textMatcher, trackerHost } from './filters'

const torrent = (over: Partial<Torrent>) => ({
  hash: 'a', name: 'Alpha', state: 'stalledUP', dlspeed: 0, upspeed: 0, category: '', tags: '', trackers_count: 1,
  has_tracker_error: false, has_tracker_warning: false, has_other_announce_error: false, ...over,
}) as Torrent
const all = [
  torrent({ hash: 'a', category: 'films/classics', tags: 'x, y' }),
  torrent({ hash: 'b', name: 'Beta 2', category: 'films', state: 'error', has_tracker_error: true }),
  torrent({ hash: 'c', name: 'Gamma', category: 'filmstrip', trackers_count: 0 }),
  torrent({ hash: 'd', name: 'Delta' }),
]
const hosts = groupTrackers({ 'udp://t.org:1/announce': ['a', 'gone'], 'https://t.org/announce': ['a', 'b'], '** [DHT] **': ['d'] })
const pick = (f: object) => filterTorrents(all, { ...noFilters(), ...f }, hosts).map((t) => t.hash).join('')

it('filters like the stock WebUI', () => {
  expect(pick({})).toBe('abcd')
  expect(pick({ category: 'films' })).toBe('ab')
  expect(pick({ category: '' })).toBe('d')
  expect(pick({ tag: 'y' })).toBe('a')
  expect(pick({ tag: '' })).toBe('bcd')
  expect(pick({ tracker: 't.org' })).toBe('ab')
  expect(pick({ tracker: ':none' })).toBe('c')
  expect(pick({ tracker: ':error', status: 'errored' })).toBe('b')
  expect(pick({ text: '(', regex: true })).toBe('')
})

it('matches text by words, exclusions and regular expressions', () => {
  expect(textMatcher('AL pha', false)!('alpha')).toBe(true)
  expect(textMatcher('alpha -beta', false)!('Alpha Beta')).toBe(false)
  expect(textMatcher('+', false)!('x')).toBe(true)
  expect(textMatcher('^\\S+$', true)!('One Two')).toBe(false)
  expect(textMatcher('[', true)).toBeNull()
})

it('counts each filter value once per torrent', () => {
  const n = countTorrents(all, hosts)
  expect(n.status).toMatchObject({ all: 4, seeding: 3, errored: 1 })
  expect(n.category).toEqual({ '': 1, films: 2, 'films/classics': 1, filmstrip: 1 })
  expect(n.tag).toEqual({ '': 3, x: 1, y: 1 })
  expect(n.tracker).toMatchObject({ 't.org': 2, ':none': 1, ':error': 1 })
})

it('reads tracker hosts and orders categories as a tree', () => {
  expect(trackerHost('udp://a.b:80/x')).toBe('a.b')
  expect(trackerHost('** [PeX] **')).toBe('** [PeX] **')
  const names = ['b', 'a-1', 'a/z', 'a', 'a/z/q']
  expect(categoryTree(names).map((c) => [c.label, c.depth])).toEqual([['a', 0], ['z', 1], ['q', 2], ['a-1', 0], ['b', 0]])
  expect(categoryTree(names, new Set(['a'])).map((c) => c.name)).toEqual(['a', 'a-1', 'b'])
})
