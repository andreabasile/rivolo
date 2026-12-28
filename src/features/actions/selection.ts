import { isChecking, isErrored, isStopped } from '@/lib/torrent-state'
import type { Torrent } from '@/lib/types'

/** The value every torrent shares, or undefined when they differ. */
export function common<K extends keyof Torrent>(torrents: Torrent[], key: K): Torrent[K] | undefined {
  const first = torrents[0]?.[key]
  return torrents.every((x) => x[key] === first) ? first : undefined
}

export const joinHashes = (torrents: Torrent[]) => torrents.map((x) => x.hash).join('|')
export const tagsOf = (torrent: Pick<Torrent, 'tags'>) => (torrent.tags ? torrent.tags.split(', ') : [])

/** What Enter means in "find or create": the label with exactly that name, or a new one. */
export function typedLabel(text: string, labels: string[]): { name: string; isNew: boolean } | undefined {
  const name = text.trim()
  return name ? { name, isNew: !labels.includes(name) } : undefined
}

export const isFinished = (torrent: Pick<Torrent, 'progress'>) => torrent.progress === 1

/** Which state changes make sense, following qBittorrent's transfer list menu. */
export function possible(torrents: Pick<Torrent, 'state' | 'force_start'>[]) {
  // Errored and checking torrents can always be restarted.
  const stuck = (x: Pick<Torrent, 'state'>) => isErrored(x.state) || isChecking(x.state)
  return {
    start: torrents.some((x) => isStopped(x.state) || x.force_start || stuck(x)),
    stop: torrents.some((x) => !isStopped(x.state)),
    force: torrents.some((x) => !x.force_start || isErrored(x.state)),
    reannounce: torrents.some((x) => !isStopped(x.state) && !stuck(x) && !x.state.startsWith('queued')),
  }
}

export const USE_DEFAULT = -2
export const NO_LIMIT = -1
export type ShareMode = 'default' | 'none' | 'custom'
type ShareFields = Pick<Torrent, 'ratio_limit' | 'seeding_time_limit' | 'inactive_seeding_time_limit'
  | 'max_ratio' | 'max_seeding_time' | 'max_inactive_seeding_time'>

export function shareMode(x: ShareFields): ShareMode {
  const own = [x.ratio_limit, x.seeding_time_limit, x.inactive_seeding_time_limit]
  if (own.every((limit) => limit === USE_DEFAULT)) return 'default'
  const effective = [x.max_ratio, x.max_seeding_time, x.max_inactive_seeding_time]
  return effective.every((limit) => limit === NO_LIMIT) ? 'none' : 'custom'
}
