import type { Torrent, TorrentState } from './types'

export type Tone = 'down' | 'up' | 'done' | 'queued' | 'stopped' | 'danger'

export const isStopped = (s: TorrentState) => s === 'stoppedDL' || s === 'stoppedUP'
export const isErrored = (s: TorrentState) => s === 'error' || s === 'missingFiles'
export const isChecking = (s: TorrentState) => s.startsWith('checking')

/** Colour token for a state, following qBittorrent's transfer list. */
export function tone(s: TorrentState): Tone {
  if (isErrored(s) || s === 'unknown') return 'danger'
  if (s === 'stoppedUP') return 'done'
  if (s === 'stoppedDL') return 'stopped'
  if (s.startsWith('queued')) return 'queued'
  if (s === 'uploading' || s === 'stalledUP' || s === 'forcedUP') return 'up'
  return 'down'
}

export const statusFilters = [
  'all', 'downloading', 'seeding', 'completed', 'running', 'stopped', 'active', 'inactive',
  'stalled', 'stalled_uploading', 'stalled_downloading', 'checking', 'moving', 'errored',
] as const
export type StatusFilter = (typeof statusFilters)[number]

/** Same semantics as the stock WebUI's sidebar filters. */
export function matchesStatus(torrent: Pick<Torrent, 'state' | 'dlspeed' | 'upspeed'>, f: StatusFilter): boolean {
  const s = torrent.state
  const active = torrent.upspeed > 0 || torrent.dlspeed > 0
  switch (f) {
    case 'all': return true
    case 'downloading': return s === 'downloading' || s.includes('DL')
    case 'seeding': return s === 'uploading' || s === 'forcedUP' || s === 'stalledUP' || s === 'queuedUP' || s === 'checkingUP'
    case 'completed': return s === 'uploading' || s.includes('UP')
    case 'running': return !isStopped(s)
    case 'stopped': return isStopped(s)
    case 'active': return active
    case 'inactive': return !active
    case 'stalled': return s === 'stalledUP' || s === 'stalledDL'
    case 'stalled_uploading': return s === 'stalledUP'
    case 'stalled_downloading': return s === 'stalledDL'
    case 'checking': return isChecking(s)
    case 'moving': return s === 'moving'
    case 'errored': return isErrored(s) || s === 'unknown'
  }
}
