import { expect, it } from 'vitest'
import type { Torrent } from '@/lib/types'
import { sortTorrents } from './columns'

it('sorts by column with a stable order for ties', () => {
  const list = [
    { hash: '1', name: 'Part 10', priority: 0, state: 'error', num_seeds: 9, num_complete: 1 },
    { hash: '2', name: 'part 2', priority: 2, state: 'downloading', num_seeds: 0, num_complete: 5 },
    { hash: '3', name: 'Part 1', priority: 0, state: 'downloading', num_seeds: 3, num_complete: 5 },
  ] as Torrent[]
  const order = (id: string, desc = false) => sortTorrents(list, id, desc).map((t) => t.hash).join('')
  expect(order('name')).toBe('321')
  expect(order('name', true)).toBe('123')
  expect(order('priority')).toBe('231')
  expect(order('priority', true)).toBe('312')
  expect(order('status')).toBe('321')
  expect(order('num_seeds', true)).toBe('321')
})
