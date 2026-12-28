import { matchesStatus, statusFilters, type StatusFilter } from '@/lib/torrent-state'
import type { Torrent } from '@/lib/types'

export const searchFields = ['name', 'save_path', 'infohash_v1', 'infohash_v2'] as const
export type SearchField = (typeof searchFields)[number]

/** Tracker filters that are not a host; the colon keeps them apart from host names. */
export const trackerIssues = [':none', ':error', ':announce', ':warning'] as const

export interface Filters {
  status: StatusFilter
  /** null = any, '' = uncategorised; a category includes its subcategories */
  category: string | null
  /** null = any, '' = untagged */
  tag: string | null
  /** null = any, a host, or one of trackerIssues */
  tracker: string | null
  text: string
  field: SearchField
  regex: boolean
}

export const noFilters = (): Filters =>
  ({ status: 'all', category: null, tag: null, tracker: null, text: '', field: 'name', regex: false })

export const tagsOf = (t: Pick<Torrent, 'tags'>) => (t.tags ? t.tags.split(', ') : [])

/** Host of a tracker URL, or the input itself when it is not a URL. */
export function trackerHost(url: string): string {
  if (!/^(https?|udp):/i.test(url)) return url
  try {
    // URL only exposes the host of schemes it knows.
    return new URL(url.replace(/^udp:/i, 'https:')).hostname || url
  } catch {
    return url
  }
}

export function groupTrackers(trackers: Record<string, string[]>): Map<string, Set<string>> {
  const hosts = new Map<string, Set<string>>()
  for (const [url, hashes] of Object.entries(trackers)) {
    const host = trackerHost(url)
    const known = hosts.get(host) ?? new Set()
    for (const hash of hashes) known.add(hash)
    hosts.set(host, known)
  }
  return hosts
}

/** Text predicate, or null when the regular expression is invalid. Plain words are ANDed; "-word" excludes. */
export function textMatcher(text: string, regex: boolean): ((value: string) => boolean) | null {
  const query = text.trim()
  if (!query) return () => true
  if (regex) {
    try {
      const pattern = new RegExp(query, 'i')
      return (value) => pattern.test(value)
    } catch {
      return null
    }
  }
  const terms = query.toLowerCase().split(/\s+/).map((term) => {
    const signed = /^[+-]/.test(term)
    return { word: signed ? term.slice(1) : term, exclude: term[0] === '-' }
  }).filter((term) => term.word)
  return (value) => {
    const haystack = value.toLowerCase()
    return terms.every((term) => haystack.includes(term.word) !== term.exclude)
  }
}

export function filterTorrents(all: Torrent[], f: Filters, hosts: Map<string, Set<string>>): Torrent[] {
  const matchesText = textMatcher(f.text, f.regex)
  if (!matchesText) return []
  return all.filter((t) => {
    if (!matchesStatus(t, f.status)) return false
    if (f.category === '' ? t.category : f.category !== null && !`${t.category}/`.startsWith(`${f.category}/`)) return false
    if (f.tag === '' ? t.tags : f.tag !== null && !tagsOf(t).includes(f.tag)) return false
    if (f.tracker !== null && !matchesTracker(t, f.tracker, hosts)) return false
    return matchesText(t[f.field] ?? '')
  })
}

export function matchesTracker(t: Torrent, tracker: string, hosts: Map<string, Set<string>>): boolean {
  switch (tracker) {
    case ':none': return t.trackers_count === 0
    case ':error': return t.has_tracker_error
    case ':announce': return t.has_other_announce_error
    case ':warning': return t.has_tracker_warning
    default: return hosts.get(tracker)?.has(t.hash) ?? false
  }
}

const parentOf = (category: string) => category.slice(0, Math.max(0, category.lastIndexOf('/')))

/** Torrents per filter value, regardless of the other filters, like the stock sidebar. */
export function countTorrents(all: Torrent[], hosts: Map<string, Set<string>>) {
  const status = Object.fromEntries(statusFilters.map((f) => [f, 0])) as Record<StatusFilter, number>
  const category: Record<string, number> = { '': 0 }
  const tag: Record<string, number> = { '': 0 }
  const tracker: Record<string, number> = {}
  const known = new Set<string>()
  for (const t of all) {
    known.add(t.hash)
    for (const f of statusFilters) if (matchesStatus(t, f)) status[f]++
    if (!t.category) category['']!++
    for (let c = t.category; c; c = parentOf(c)) category[c] = (category[c] ?? 0) + 1
    if (!t.tags) tag['']!++
    for (const name of tagsOf(t)) tag[name] = (tag[name] ?? 0) + 1
  }
  for (const issue of trackerIssues) tracker[issue] = all.filter((t) => matchesTracker(t, issue, hosts)).length
  for (const [host, hashes] of hosts) tracker[host] = [...hashes].filter((hash) => known.has(hash)).length
  return { status, category, tag, tracker }
}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })
export const compareText = collator.compare

export interface CategoryNode { name: string; label: string; depth: number; hasChildren: boolean }

/** Depth-first category tree, skipping the children of collapsed categories. */
export function categoryTree(names: string[], collapsed: ReadonlySet<string> = new Set()): CategoryNode[] {
  const known = new Set(names)
  const nodes: CategoryNode[] = []
  const sorted = [...names].sort((a, b) => {
    const x = a.split('/'), y = b.split('/')
    for (let i = 0; i < Math.min(x.length, y.length); i++) {
      const order = compareText(x[i]!, y[i]!) || (x[i]! < y[i]! ? -1 : x[i]! > y[i]! ? 1 : 0)
      if (order) return order
    }
    return x.length - y.length
  })
  for (const name of sorted) {
    const ancestors: string[] = []
    for (let p = parentOf(name); p; p = parentOf(p)) if (known.has(p)) ancestors.push(p)
    if (ancestors.some((a) => collapsed.has(a))) continue
    nodes.push({
      name,
      label: ancestors[0] ? name.slice(ancestors[0].length + 1) : name,
      depth: ancestors.length,
      hasChildren: names.some((other) => other.startsWith(`${name}/`)),
    })
  }
  return nodes
}
