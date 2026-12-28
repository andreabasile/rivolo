import { expect, it } from 'vitest'
import { applyMainData, createStore } from './sync'

it('merges partial updates and applies removals', () => {
  const s = createStore()
  applyMainData(s, { rid: 1, full_update: true, torrents: { a: { name: 'A', progress: 0 }, b: { name: 'B' } }, tags: ['x', 'y'], categories: { films: { name: 'films', savePath: '/f' } }, trackers: { 'http://t': ['a'] } })
  applyMainData(s, { rid: 2, torrents: { a: { progress: 0.5 } }, torrents_removed: ['b'], tags_removed: ['x'], categories: { films: { savePath: '/g' } }, trackers_removed: ['http://t'] })
  expect(s.torrents).toEqual({ a: { hash: 'a', name: 'A', progress: 0.5 } })
  expect(s.tags).toEqual(['y'])
  expect(s.categories.films).toEqual({ name: 'films', savePath: '/g' })
  expect(s.trackers).toEqual({})
  applyMainData(s, { rid: 1, full_update: true })
  expect(s.torrents).toEqual({})
})
