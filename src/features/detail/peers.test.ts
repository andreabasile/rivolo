import { expect, it } from 'vitest'
import { mergePeers, sortPeers, type Peer } from './peers'

it('merges incremental answers', () => {
  let peers = mergePeers(new Map(), { rid: 1, full_update: true, peers: { 'a:1': { client: 'X', dl_speed: 0 }, 'b:1': { client: '' } } })
  peers = mergePeers(peers, { rid: 2, peers: { 'a:1': { dl_speed: 9 } }, peers_removed: ['b:1'] })
  expect([...peers.values()]).toEqual([{ id: 'a:1', client: 'X', dl_speed: 9 }])
  expect(mergePeers(peers, { rid: 3, full_update: true }).size).toBe(0)
})

it('sorts by value, connected peers first, then address', () => {
  const peer = (id: string, dl_speed: number, client = 'X') => ({ id, dl_speed, client }) as Peer
  const sorted = sortPeers([peer('10.0.0.10:1', 0), peer('10.0.0.9:1', 0), peer('1.1.1.1:1', 0, ''), peer('z', 5)], 'dl_speed', true)
  expect(sorted.map((p) => p.id)).toEqual(['z', '10.0.0.9:1', '10.0.0.10:1', '1.1.1.1:1'])
})
