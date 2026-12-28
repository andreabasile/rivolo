import { computed, reactive, ref, watch } from 'vue'
import { store } from '@/lib/sync'
import { ui } from '@/lib/ui-prefs'
import { sortTorrents } from './columns'
import { countTorrents, filterTorrents, groupTrackers, noFilters, textMatcher, type Filters } from './filters'

// Module state, so filters and selection survive opening a torrent and coming back.
export const filters = reactive(noFilters())
export const clearFilters = () => Object.assign(filters, noFilters(), { field: filters.field, regex: filters.regex })
export const isFiltered = computed(() =>
  filters.status !== 'all' || filters.category !== null || filters.tag !== null || filters.tracker !== null || !!filters.text.trim())
export const badPattern = computed(() => !textMatcher(filters.text, filters.regex))

export const all = computed(() => Object.values(store.torrents))
export const hosts = computed(() => groupTrackers(store.trackers))
export const counts = computed(() => countTorrents(all.value, hosts.value))
export const visible = computed(() => sortTorrents(filterTorrents(all.value, filters, hosts.value), ui.sort, ui.sortDesc))

/** Categories whose subcategories are folded in the filter panel. */
export const collapsed = ref<ReadonlySet<string>>(new Set())

export function sortBy(id: string) {
  if (ui.sort === id) ui.sortDesc = !ui.sortDesc
  else Object.assign(ui, { sort: id, sortDesc: false })
}

// A filter whose category, tag or tracker no longer exists would hide everything for no visible reason.
watch(() => store.ready && missing(filters), (gone) => {
  for (const kind of gone || []) filters[kind] = null
})

/** Filters whose category, tag or tracker no longer exists on the server. */
function missing(f: Filters) {
  return (['category', 'tag', 'tracker'] as const).filter((kind) => {
    const value = f[kind]
    if (!value) return false
    if (kind === 'category') return !(value in store.categories)
    return kind === 'tag' ? !store.tags.includes(value) : !value.startsWith(':') && !hosts.value.has(value)
  })
}

/**
 * The current filters, frozen for a bulk action. The live ones fall back to "any" when their category, tag or
 * tracker disappears, which would silently widen the action to every torrent.
 */
export function freezeFilters() {
  const frozen: Filters = { ...filters }
  return {
    hashes: computed(() => filterTorrents(all.value, frozen, hosts.value).map((t) => t.hash)),
    /** name of the first filter that no longer exists */
    gone: computed(() => missing(frozen).map((kind) => frozen[kind]!)[0]),
  }
}

const marked = ref<ReadonlySet<string>>(new Set())
/** Phone only: rows select instead of opening. */
export const selecting = ref(false)
let anchor = ''
/** Selected torrents still on screen, in list order: hidden ones are never acted upon. */
export const selected = computed(() => visible.value.filter((t) => marked.value.has(t.hash)).map((t) => t.hash))
// Hidden torrents are dropped when the filters change, or they would come back selected when a filter falls back.
watch(() => ({ ...filters }), () => (marked.value = new Set(selected.value)))
export const isSelected = (hash: string) => marked.value.has(hash)

export function select(hash: string, how: 'only' | 'toggle' | 'range' = 'only') {
  const order = visible.value.map((t) => t.hash)
  const from = order.indexOf(anchor), to = order.indexOf(hash)
  if (how === 'range' && from >= 0) {
    marked.value = new Set(order.slice(Math.min(from, to), Math.max(from, to) + 1))
    return
  }
  anchor = hash
  const next = new Set(how === 'only' ? [] : selected.value)
  if (!next.delete(hash)) next.add(hash)
  marked.value = next
}
export const selectAll = () => (marked.value = new Set(visible.value.map((t) => t.hash)))
export const invertSelection = () => (marked.value = new Set(visible.value.filter((t) => !marked.value.has(t.hash)).map((t) => t.hash)))
export function clearSelection() {
  marked.value = new Set()
  selecting.value = false
}

/** Scroll position of the desktop table, restored after visiting a torrent. */
export const tableScroll = { left: 0, top: 0 }
