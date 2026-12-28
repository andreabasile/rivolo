import { bytes, date, duration, elapsed, number, percent, ratio, speed } from '@/lib/format'
import { t as text } from '@/lib/i18n'
import { tone } from '@/lib/torrent-state'
import type { Torrent, TorrentState } from '@/lib/types'
import { ui } from '@/lib/ui-prefs'
import { compareText, trackerHost } from './filters'

export interface Column {
  id: string
  width: number
  /** right-aligned figures */
  num?: boolean
  text: (t: Torrent) => string
  sort: (t: Torrent) => string | number
}

const stateOrder: TorrentState[] = [
  'unknown', 'forcedDL', 'downloading', 'forcedMetaDL', 'metaDL', 'stalledDL', 'forcedUP', 'uploading', 'stalledUP',
  'checkingResumeData', 'queuedDL', 'queuedUP', 'checkingUP', 'checkingDL', 'stoppedDL', 'stoppedUP', 'moving', 'missingFiles', 'error',
]
export const stateText = (t: Pick<Torrent, 'state'>) => text(`torrents.state_${stateOrder.includes(t.state) ? t.state : 'unknown'}`)
/** Stalled torrents keep the colour of their kind, faded: running, but nothing moves. */
export const stateColor = ({ state }: Pick<Torrent, 'state'>) =>
  state.startsWith('stalled') ? `color-mix(in srgb, var(--${tone(state)}) 50%, var(--muted))` : `var(--${tone(state)})`
export const etaText = (t: Pick<Torrent, 'eta' | 'progress'>) => (t.progress >= 1 && t.eta >= 8640000 ? '' : duration(t.eta))

type Key<V> = { [K in keyof Torrent]-?: Torrent[K] extends V ? K : never }[keyof Torrent]
const amount = (id: Key<number>, format: (n: number) => string, width: number): Column =>
  ({ id, width, num: true, text: (t) => format(t[id]), sort: (t) => t[id] })
const plain = (id: Key<string>, width: number): Column => ({ id, width, text: (t) => t[id], sort: (t) => t[id] })
const flow = (n: number) => (n > 0 ? speed(n) : '')
const limit = (n: number) => (n > 0 ? speed(n) : '∞')
/** "connected (in swarm)", sorted by swarm size first like the stock table */
const swarm = (id: 'num_seeds' | 'num_leechs', total: 'num_complete' | 'num_incomplete'): Column => ({
  id, width: 84, num: true,
  text: (t) => (t[total] >= 0 ? `${t[id]} (${t[total]})` : String(t[id])),
  sort: (t) => t[total] * 1e7 + t[id],
})

export const columns: Column[] = [
  { id: 'priority', width: 48, num: true, text: (t) => (t.priority > 0 ? String(t.priority) : '–'), sort: (t) => (t.priority > 0 ? t.priority : Infinity) },
  { id: 'state_icon', width: 44, text: stateText, sort: (t) => stateOrder.indexOf(t.state) },
  plain('name', 250),
  amount('size', bytes, 96),
  amount('total_size', bytes, 96),
  { id: 'progress', width: 112, text: (t) => percent(t.progress), sort: (t) => t.progress },
  { id: 'status', width: 136, text: stateText, sort: (t) => stateOrder.indexOf(t.state) },
  swarm('num_seeds', 'num_complete'),
  swarm('num_leechs', 'num_incomplete'),
  amount('dlspeed', flow, 98),
  amount('upspeed', flow, 98),
  { id: 'eta', width: 68, num: true, text: etaText, sort: (t) => t.eta },
  amount('ratio', ratio, 76),
  amount('popularity', ratio, 88),
  plain('category', 104),
  plain('tags', 120),
  amount('creation_date', date, 176),
  amount('added_on', date, 176),
  amount('completion_on', date, 176),
  { id: 'tracker', width: 160, text: (t) => (ui.fullTrackerUrl ? t.tracker : trackerHost(t.tracker)), sort: (t) => trackerHost(t.tracker) },
  amount('dl_limit', limit, 100),
  amount('up_limit', limit, 100),
  amount('downloaded', bytes, 100),
  amount('uploaded', bytes, 100),
  amount('downloaded_session', bytes, 130),
  amount('uploaded_session', bytes, 130),
  amount('amount_left', bytes, 100),
  {
    id: 'time_active', width: 190, num: true, sort: (t) => t.time_active,
    text: (t) => (t.seeding_time > 0 ? text('torrents.seededFor', { active: elapsed(t.time_active), seeding: elapsed(t.seeding_time) }) : elapsed(t.time_active)),
  },
  plain('save_path', 220),
  amount('completed', bytes, 100),
  amount('max_ratio', ratio, 100),
  amount('seen_complete', date, 176),
  { id: 'last_activity', width: 120, num: true, text: (t) => (t.last_activity > 0 ? text('torrents.ago', { time: elapsed(Date.now() / 1000 - t.last_activity) }) : '∞'), sort: (t) => t.last_activity },
  amount('availability', (n) => (n < 0 ? '–' : number(n, 3)), 100),
  plain('download_path', 220),
  { ...plain('infohash_v1', 340), text: (t) => t.infohash_v1 || '–' },
  { ...plain('infohash_v2', 520), text: (t) => t.infohash_v2 || '–' },
  amount('reannounce', duration, 116),
  { id: 'private', width: 80, text: (t) => (t.has_metadata ? text(t.private ? 'common.yes' : 'common.no') : '–'), sort: (t) => Number(t.private) },
]
export const columnById = new Map(columns.map((c) => [c.id, c]))
export const defaultColumns = ['name', 'size', 'progress', 'status', 'dlspeed', 'upspeed', 'eta', 'ratio', 'category']
export const columnLabel = (id: string) => text(`torrents.col_${id}`)

export function sortTorrents(list: Torrent[], id: string, desc: boolean): Torrent[] {
  const key = (columnById.get(id) ?? columnById.get('added_on')!).sort
  const compare = (a: string | number, b: string | number) =>
    typeof a === 'string' ? compareText(a, b as string) : a === b ? 0 : a - (b as number)
  return list
    .map((t) => ({ t, key: key(t), name: t.name }))
    .sort((a, b) => (desc ? compare(b.key, a.key) : compare(a.key, b.key)) || compareText(a.name, b.name) || (a.t.hash < b.t.hash ? -1 : 1))
    .map((x) => x.t)
}
