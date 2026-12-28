import { reactive, ref } from 'vue'
import { get } from './api'
import type { Category, MainData, ServerState, Torrent } from './types'

export function createStore() {
  return reactive({
    rid: 0,
    ready: false,
    torrents: {} as Record<string, Torrent>,
    categories: {} as Record<string, Category>,
    tags: [] as string[],
    /** tracker URL -> torrent hashes */
    trackers: {} as Record<string, string[]>,
    server: {} as ServerState,
  })
}

export function applyMainData(s: ReturnType<typeof createStore>, d: MainData) {
  if (d.full_update) {
    s.torrents = {}
    s.categories = {}
    s.tags = []
    s.trackers = {}
  }
  for (const [hash, patch] of Object.entries(d.torrents ?? {})) {
    const known = s.torrents[hash]
    if (known) Object.assign(known, patch)
    else s.torrents[hash] = { ...patch, hash } as Torrent
  }
  for (const hash of d.torrents_removed ?? []) delete s.torrents[hash]
  for (const [name, patch] of Object.entries(d.categories ?? {}))
    s.categories[name] = { ...s.categories[name], ...patch } as Category
  for (const name of d.categories_removed ?? []) delete s.categories[name]
  if (d.tags) s.tags = [...new Set([...s.tags, ...d.tags])].sort((a, b) => a.localeCompare(b))
  if (d.tags_removed) s.tags = s.tags.filter((tag) => !d.tags_removed!.includes(tag))
  Object.assign(s.trackers, d.trackers)
  for (const url of d.trackers_removed ?? []) delete s.trackers[url]
  Object.assign(s.server, d.server_state)
  s.rid = d.rid
  s.ready = true
}

/** Live mirror of sync/maindata. Read-only for features; call refresh() after a mutation. */
export const store = createStore()
export const offline = ref(false)

let timer: ReturnType<typeof setTimeout> | undefined
let running = false
let inflight: Promise<void> | undefined

function pull() {
  return (inflight ??= (async () => {
    try {
      applyMainData(store, await get<MainData>('sync/maindata', { rid: store.rid }))
      offline.value = false
    } catch {
      offline.value = true
    } finally {
      inflight = undefined
    }
  })())
}

async function loop() {
  clearTimeout(timer)
  await pull()
  clearTimeout(timer)
  if (running && !document.hidden)
    timer = setTimeout(loop, offline.value ? 5000 : store.server.refresh_interval || 1500)
}

/** Fetch now, so the UI reflects a mutation without waiting for the next tick. */
export async function refresh() {
  await inflight
  await loop()
}

export function startSync() {
  if (running) return
  running = true
  store.rid = 0
  void loop()
}

export function stopSync() {
  running = false
  clearTimeout(timer)
}

if (typeof document !== 'undefined')
  document.addEventListener('visibilitychange', () => running && !document.hidden && void loop())
