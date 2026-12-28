import type { Category, Torrent } from '@/lib/types'

export type SourceKind = 'magnet' | 'hash' | 'url' | 'invalid'
export interface Source { text: string; kind: SourceKind; name: string; /** info hashes, lower case */ ids: string[] }

const HASH = /^([0-9a-f]{40}|[0-9a-f]{64}|[a-z2-7]{32})$/i

/** Splits pasted text: one source per line, or several links glued together with spaces. */
export const splitSources = (text: string) => [
  ...new Set(text.split(/\n|\s+(?=magnet:|https?:\/\/)/i).map((line) => line.trim()).filter(Boolean)),
]

function base32ToHex(text: string) {
  const bits = [...text.toUpperCase()].map((c) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5, '0')).join('')
  return bits.match(/.{4}/g)!.map((nibble) => parseInt(nibble, 2).toString(16)).join('')
}
const normalizeHash = (hash: string) => (hash.length === 32 ? base32ToHex(hash) : hash.toLowerCase())

export function parseSource(text: string): Source {
  if (HASH.test(text)) return { text, kind: 'hash', name: text, ids: [normalizeHash(text)] }
  if (/^magnet:\?/i.test(text)) {
    const params = new URLSearchParams(text.slice(8))
    const ids = [...params].filter(([key]) => /^xt(\.\d+)?$/.test(key)).flatMap(([, topic]) => {
      const hash = topic.replace(/^urn:btih:/i, '').replace(/^urn:btmh:1220/i, '')
      return HASH.test(hash) ? [normalizeHash(hash)] : []
    })
    return { text, kind: ids.length ? 'magnet' : 'invalid', name: params.get('dn') || ids[0] || text, ids }
  }
  if (/^(https?|ftp):\/\/[^/\s]/i.test(text)) return { text, kind: 'url', name: text, ids: [] }
  return { text, kind: 'invalid', name: text, ids: [] }
}
export const isSource = (text: string) => parseSource(text).kind !== 'invalid'

/** The torrent already in the list, if any of these info hashes belongs to it. */
export const findExisting = (ids: string[], torrents: Record<string, Torrent>) =>
  ids.length ? Object.values(torrents).find((x) => ids.includes(x.hash) || ids.includes(x.infohash_v1) || ids.includes(x.infohash_v2)) : undefined

export function sourceFromHash(hash: string): string | null {
  const raw = /^#\/?(?:\?add|download)=(.+)$/s.exec(hash)?.[1]
  if (!raw) return null
  if (/^(magnet:\?|https?:\/\/)/i.test(raw)) return raw
  try {
    return decodeURIComponent(raw)
  } catch {
    return raw
  }
}

interface PathPrefs { save_path: string; temp_path: string; temp_path_enabled: boolean; use_category_paths_in_manual_mode: boolean }
type Categories = Record<string, Pick<Category, 'savePath' | 'download_path'>>

const join = (base: string, path: string) =>
  /^(\/|\\|[a-z]:)/i.test(path) ? path : `${base.replace(/[/\\]$/, '')}/${path}`
const split = (name: string) => {
  const at = name.lastIndexOf('/')
  return { parent: name.slice(0, Math.max(at, 0)), leaf: name.slice(at + 1) }
}

/** Same rules as SessionImpl::categorySavePath: subcategories without a path live inside their parent's. */
export function categorySavePath(name: string, categories: Categories, prefs: PathPrefs): string {
  if (!name) return prefs.save_path
  const { parent, leaf } = split(name)
  const own = categories[name]?.savePath
  return own ? join(prefs.save_path, own) : join(categorySavePath(parent, categories, prefs), leaf)
}

/** Folder for incomplete files, or '' when the category does not use one (SessionImpl::categoryDownloadPath). */
export function categoryDownloadPath(name: string, categories: Categories, prefs: PathPrefs, force = false): string {
  const enabled = (n: string): boolean => {
    if (!n) return prefs.temp_path_enabled
    const option = categories[n]?.download_path
    return option == null ? enabled(split(n).parent) : option !== false
  }
  if (!force && !enabled(name)) return ''
  if (!name) return prefs.temp_path
  const { parent, leaf } = split(name)
  const own = categories[name]?.download_path
  return join(categoryDownloadPath(parent, categories, prefs, true), typeof own === 'string' && own ? own : leaf)
}

/** What qBittorrent uses when no path is sent. */
export function defaultPaths(category: string, auto: boolean, categories: Categories, prefs: PathPrefs) {
  const own = auto || prefs.use_category_paths_in_manual_mode
  const incomplete = categoryDownloadPath(category, categories, prefs)
  return {
    save: categorySavePath(own ? category : '', categories, prefs),
    incomplete: auto ? incomplete : (own && incomplete) || prefs.temp_path,
  }
}

export interface AddOptions {
  category: string; tags: string[]; rename: string
  auto: boolean
  /** null = untouched, follows the category */
  savePath: string | null
  useIncomplete: boolean; incompletePath: string | null
  layout: string
  start: boolean; force: boolean; stopCondition: string; top: boolean; skipCheck: boolean
  sequential: boolean; firstLast: boolean
  /** KiB/s; empty = no limit */
  dlLimit: number | ''; upLimit: number | ''
  share: 'default' | 'none' | 'custom'
  ratio: number | ''; seedingTime: number | ''; inactiveTime: number | ''
  shareMode: string; shareAction: string
  downloader: string
}

export const defaultOptions = (prefs: Record<string, any>): AddOptions => ({
  category: '', tags: [], rename: '',
  auto: prefs.auto_tmm_enabled, savePath: null, useIncomplete: prefs.temp_path_enabled, incompletePath: null,
  layout: prefs.torrent_content_layout,
  start: !prefs.add_stopped_enabled, force: false, stopCondition: prefs.torrent_stop_condition,
  top: prefs.add_to_top_of_queue, skipCheck: false,
  sequential: false, firstLast: false, dlLimit: '', upLimit: '',
  share: 'default', ratio: '', seedingTime: '', inactiveTime: '', shareMode: 'Default', shareAction: 'Default',
  downloader: '',
})

/** Parameters of torrents/add shared by every torrent of the batch. */
export function addParams(o: AddOptions, single: boolean) {
  const rate = (kib: number | '') => (Number(kib) > 0 ? Math.round(Number(kib) * 1024) : undefined)
  const limit = (value: number | '') => (o.share === 'custom' && value !== '' ? value : -1)
  return {
    category: o.category.trim() || undefined,
    tags: o.tags.join(',') || undefined,
    rename: (single && o.rename.trim()) || undefined,
    autoTMM: o.auto,
    savepath: (!o.auto && o.savePath?.trim()) || undefined,
    useDownloadPath: o.auto ? undefined : o.useIncomplete,
    downloadPath: (!o.auto && o.useIncomplete && o.incompletePath?.trim()) || undefined,
    contentLayout: o.layout,
    stopped: !o.start,
    forced: o.start && o.force,
    stopCondition: o.stopCondition,
    addToTopOfQueue: o.top,
    seedMode: o.skipCheck,
    sequentialDownload: o.sequential,
    firstLastPiecePrio: o.firstLast,
    dlLimit: rate(o.dlLimit),
    upLimit: rate(o.upLimit),
    ...(o.share !== 'default' && {
      ratioLimit: limit(o.ratio),
      seedingTimeLimit: limit(o.seedingTime),
      inactiveSeedingTimeLimit: limit(o.inactiveTime),
    }),
    ...(o.share === 'custom' && { shareLimitsMode: o.shareMode, shareLimitAction: o.shareAction }),
  }
}
