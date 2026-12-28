import { reactive, watch, watchEffect } from 'vue'
import { post } from './api'

const KEY = 'qbit-minimal'
const defaults = {
  theme: 'auto' as 'auto' | 'light' | 'dark',
  lang: 'auto' as 'auto' | 'en' | 'it',
  sort: 'added_on',
  sortDesc: true,
  /** visible desktop table columns; empty = defaults of the table */
  columns: [] as string[],
  columnWidths: {} as Record<string, number>,
  speedInTitle: true,
  showSearch: true,
  showRss: true,
  showLog: true,
  /** log message types shown (1 normal, 2 info, 4 warning, 8 critical) */
  logLevels: [1, 2, 4, 8],
  density: 'comfortable' as 'comfortable' | 'compact',
  hideEmptyFilters: false,
  /** tracker column: whole URL instead of the host */
  fullTrackerUrl: false,
  /** 'auto' or a key of dateFormats in format.ts */
  dateFormat: 'auto',
  dblclickDownloading: 'details' as 'details' | 'toggle' | 'none',
  dblclickCompleted: 'details' as 'details' | 'toggle' | 'none',
  dblclickFilter: 'reset' as 'reset' | 'none',
}
export type UiPrefs = typeof defaults

function load(): Partial<UiPrefs> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}')
  } catch {
    return {}
  }
}

/** Interface preferences: kept in localStorage, and shared between devices once syncUiPrefs() has run. */
export const ui = reactive<UiPrefs>({ ...structuredClone(defaults), ...(typeof localStorage === 'undefined' ? {} : load()) })

// Everything is shared through qBittorrent's clientdata, one namespaced key per preference so two open
// tabs do not overwrite each other. The theme stays on the device: a phone and a desk want different ones.
const PREFIX = `${KEY}.`
const shared = Object.keys(defaults).filter((key) => key !== 'theme') as (keyof UiPrefs)[]
const defaultJson = Object.fromEntries(shared.map((key) => [key, JSON.stringify(defaults[key])]))
/** What the server holds, as JSON per key; null until it has been read. */
let saved: Record<string, string> | null = null

const kind = (value: unknown) => (Array.isArray(value) ? 'array' : value === null ? 'null' : typeof value)

/** Picks the known, well-typed preferences out of a clientdata reply. */
export function fromClientData(data: Record<string, unknown>): Partial<UiPrefs> {
  const known = shared.filter((key) => kind(data[PREFIX + key]) === kind(defaults[key]))
  return Object.fromEntries(known.map((key) => [key, data[PREFIX + key]]))
}

/** clientdata entries whose value differs from what the server holds (or from the default when it holds none). */
export function clientDataChanges(current: Partial<UiPrefs>, server: Record<string, string>): Record<string, unknown> {
  const changed = shared.filter((key) => JSON.stringify(current[key]) !== (server[key] ?? defaultJson[key]))
  return Object.fromEntries(changed.map((key) => [PREFIX + key, current[key]]))
}

async function store() {
  if (!saved) return
  const data = clientDataChanges(ui, saved)
  if (!Object.keys(data).length) return
  try {
    await post('clientdata/store', { data: JSON.stringify(data) })
    for (const [key, value] of Object.entries(data)) saved[key.slice(PREFIX.length)] = JSON.stringify(value)
  } catch {
    // Kept locally; the next change sends it again.
  }
}

/** Call after login: the server's values win, local ones it does not know yet are uploaded. */
export async function syncUiPrefs() {
  try {
    const data = await post<Record<string, unknown>>('clientdata/load', { keys: JSON.stringify(shared.map((key) => PREFIX + key)) })
    const remote = fromClientData(data)
    saved = Object.fromEntries(Object.entries(remote).map(([key, value]) => [key, JSON.stringify(value)]))
    Object.assign(ui, remote)
    await store()
  } catch {
    saved = null
  }
}

if (typeof document !== 'undefined') {
  let timer: ReturnType<typeof setTimeout> | undefined
  watch(ui, () => {
    localStorage.setItem(KEY, JSON.stringify(ui))
    clearTimeout(timer)
    timer = setTimeout(store, 400)
  }, { deep: true })
  document.addEventListener('visibilitychange', () => document.hidden && void store())

  watchEffect(() => (document.documentElement.dataset.density = ui.density))

  const system = matchMedia('(prefers-color-scheme: dark)')
  const apply = () => {
    document.documentElement.dataset.theme = ui.theme === 'auto' ? (system.matches ? 'dark' : 'light') : ui.theme
    // The browser's own bars must follow a theme chosen by hand, too.
    const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()
    if (bg) for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name=theme-color]')) meta.content = bg
  }
  watchEffect(apply)
  system.addEventListener('change', apply)
}
