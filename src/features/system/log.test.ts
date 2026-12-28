import { expect, it } from 'vitest'
import { filterMessages, filterPeers } from './log'

it('filters by level and words, newest first', () => {
  const list = [
    { id: 0, timestamp: 1, type: 1, message: 'Torrent added. "Big Buck Bunny"' },
    { id: 1, timestamp: 2, type: 4, message: 'Tracker warning' },
    { id: 2, timestamp: 3, type: 1, message: 'Torrent removed. "Big Buck Bunny"' },
  ]
  expect(filterMessages(list, [1, 4], '').map((m) => m.id)).toEqual([2, 1, 0])
  expect(filterMessages(list, [1], 'bunny ADDED').map((m) => m.id)).toEqual([0])
  expect(filterMessages(list, [], '')).toEqual([])
  expect(filterPeers([{ id: 0, timestamp: 1, ip: '192.0.2.1', blocked: true, reason: 'IP filter' }], '192 filter')).toHaveLength(1)
})
