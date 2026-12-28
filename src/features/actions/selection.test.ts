import { tagsOf } from '@/lib/labels'
import { expect, it } from 'vitest'
import type { Torrent } from '@/lib/types'
import { common, possible, shareMode, typedLabel } from './selection'

const torrent = (patch: Partial<Torrent>) => ({ state: 'stalledUP', force_start: false, ...patch }) as Torrent

it('finds the shared value or reports a mix', () => {
  expect(common([torrent({ category: 'a' }), torrent({ category: 'a' })], 'category')).toBe('a')
  expect(common([torrent({ category: 'a' }), torrent({ category: '' })], 'category')).toBeUndefined()
})

it('offers only the state changes that do something', () => {
  expect(possible([torrent({ state: 'stoppedUP' })])).toEqual({ start: true, stop: false, force: true, reannounce: false })
  expect(possible([torrent({ state: 'stalledUP' })])).toEqual({ start: false, stop: true, force: true, reannounce: true })
  expect(possible([torrent({ state: 'forcedUP', force_start: true })])).toEqual({ start: true, stop: true, force: false, reannounce: true })
  expect(possible([torrent({ state: 'missingFiles', force_start: true })])).toEqual({ start: true, stop: true, force: true, reannounce: false })
  expect(possible([torrent({ state: 'queuedDL' }), torrent({ state: 'stoppedDL' })])).toEqual({ start: true, stop: true, force: true, reannounce: false })
})

it('splits tags', () => {
  expect(tagsOf({ tags: '' })).toEqual([])
  expect(tagsOf({ tags: 'a, b c' })).toEqual(['a', 'b c'])
})

it('applies exactly the typed label', () => {
  const labels = ['rev Anime TV', 'TV']
  expect(typedLabel(' TV ', labels)).toEqual({ name: 'TV', isNew: false })
  expect(typedLabel('Anime', labels)).toEqual({ name: 'Anime', isNew: true })
  expect(typedLabel('tv', labels)).toEqual({ name: 'tv', isNew: true })
  expect(typedLabel('  ', labels)).toBeUndefined()
})

it('reads the share limit mode', () => {
  const limits = (own: number[], max: number[]) => torrent({
    ratio_limit: own[0], seeding_time_limit: own[1], inactive_seeding_time_limit: own[2],
    max_ratio: max[0], max_seeding_time: max[1], max_inactive_seeding_time: max[2],
  })
  expect(shareMode(limits([-2, -2, -2], [2, -1, -1]))).toBe('default')
  expect(shareMode(limits([-1, -1, -1], [-1, -1, -1]))).toBe('none')
  expect(shareMode(limits([1.5, -1, -1], [1.5, -1, -1]))).toBe('custom')
})
