/** Search results come from third-party sites through plugins: treat every string as untrusted. */
export interface SearchResult {
  fileName: string; fileUrl: string; fileSize: number; nbSeeders: number; nbLeechers: number
  engineName: string; siteUrl: string; descrLink: string; pubDate: number
}
/** `id` is the position in the server's list: plugins may return the same link twice. */
export type Row = SearchResult & { id: number }

export const sizeUnits = ['B', 'KiB', 'MiB', 'GiB', 'TiB', 'PiB', 'EiB'] as const
type SizeUnit = (typeof sizeUnits)[number]

/** Empty number inputs give ''. */
type Bound = number | ''
export interface Filter {
  text: string
  minSeeds: Bound; maxSeeds: Bound
  minSize: Bound; minUnit: SizeUnit; maxSize: Bound; maxUnit: SizeUnit
}
export const emptyFilter = (): Filter => ({
  text: '', minSeeds: '', maxSeeds: '', minSize: '', minUnit: 'MiB', maxSize: '', maxUnit: 'GiB',
})

export const sortKeys = ['nbSeeders', 'nbLeechers', 'fileSize', 'fileName', 'pubDate', 'engineName'] as const
export type SortKey = (typeof sortKeys)[number]

const words = (text: string) => text.toLowerCase().split(' ').filter((w) => w && w !== '+' && w !== '-')

/** Every word must appear; "-word" excludes, as in the stock WebUI. */
export function containsAllTerms(text: string, terms: string[]) {
  const haystack = text.toLowerCase()
  return terms.every((term) =>
    term.startsWith('-') ? !haystack.includes(term.slice(1)) : haystack.includes(term.replace(/^\+/, '')))
}

/** Zero, empty and negative mean "no limit"; swapped limits are put right. */
function range(min: number, max: number): [number, number] {
  const low = min > 0 ? min : 0, high = max > 0 ? max : Infinity
  return low > high ? [high, low] : [low, high]
}

const bytesOf = (value: Bound, unit: SizeUnit) => Number(value) * 1024 ** sizeUnits.indexOf(unit)

export function filterResults<R extends SearchResult>(rows: readonly R[], filter: Filter, pattern = '') {
  const terms = [...words(filter.text), ...words(pattern)]
  const [minSeeds, maxSeeds] = range(Number(filter.minSeeds), Number(filter.maxSeeds))
  const [minSize, maxSize] = range(bytesOf(filter.minSize, filter.minUnit), bytesOf(filter.maxSize, filter.maxUnit))
  // Unknown values are -1, so only a lower limit hides them.
  return rows.filter((r) =>
    r.nbSeeders <= maxSeeds && (!minSeeds || r.nbSeeders >= minSeeds)
    && r.fileSize <= maxSize && (!minSize || r.fileSize >= minSize)
    && containsAllTerms(r.fileName, terms))
}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })

export function sortResults<R extends SearchResult>(rows: R[], key: SortKey, desc: boolean) {
  const sign = desc ? -1 : 1
  return rows.sort((a, b) => {
    const x = a[key], y = b[key]
    return sign * (typeof x === 'number' ? x - (y as number) : collator.compare(x, y as string))
  })
}

/** The URL when it is safe to open, otherwise undefined. */
export function httpUrl(text: string): string | undefined {
  try {
    const url = new URL(text)
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : undefined
  } catch {
    return undefined
  }
}

export const hostOf = (text: string) => {
  const url = httpUrl(text)
  return url ? new URL(url).hostname.replace(/^www\./, '') : text
}

/** Names of the plugins in a Python traceback from qBittorrent's log. */
export const failedPlugins = (log: string) =>
  [...new Set([...log.matchAll(/engines[/\\](\w+)\.py/g)].map((m) => m[1]!))]
