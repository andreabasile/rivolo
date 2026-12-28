export interface Peer {
  /** ip:port or I2P destination; what copy and ban work with */
  id: string
  ip?: string; port?: number; i2p_dest?: string; host_name?: string; country?: string | null; country_code?: string | null
  client: string; peer_id_client: string; connection: string; flags: string; flags_desc: string; files: string
  progress: number; relevance: number; contribution: number
  dl_speed: number; up_speed: number; downloaded: number; uploaded: number
}
export interface PeersData {
  rid: number; full_update?: boolean; show_flags?: boolean
  peers?: Record<string, Partial<Peer>>; peers_removed?: string[]
}
export type PeerSort = 'ip' | 'country' | 'client' | 'connection' | 'flags' | 'progress' | 'dl_speed' | 'up_speed' | 'downloaded' | 'uploaded' | 'relevance' | 'contribution'

/** Applies an incremental sync/torrentPeers answer. */
export function mergePeers(known: Map<string, Peer>, data: PeersData): Map<string, Peer> {
  const next = new Map(data.full_update ? [] : known)
  for (const [id, patch] of Object.entries(data.peers ?? {})) next.set(id, { ...next.get(id), ...patch, id } as Peer)
  for (const id of data.peers_removed ?? []) next.delete(id)
  return next
}

const natural = new Intl.Collator(undefined, { numeric: true })
/** Ties keep a stable order, so idle peers do not jump around. */
export function sortPeers(peers: Peer[], key: PeerSort, desc: boolean): Peer[] {
  return peers.sort((a, b) => {
    const x = a[key] ?? '', y = b[key] ?? ''
    const order = typeof x === 'number' && typeof y === 'number' ? x - y : natural.compare(String(x), String(y))
    return (desc ? -order : order) || Number(!a.client) - Number(!b.client) || natural.compare(a.id, b.id)
  })
}
