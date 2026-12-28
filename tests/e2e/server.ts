import { resolve } from 'node:path'
import { makeTorrent } from './torrent'

export const BASE_URL = process.env.E2E_URL ?? 'http://localhost:18111'
/** Instance created by `scripts/dev-instance.sh <name> <port>`. */
export const INSTANCE = process.env.E2E_INSTANCE ?? 'e2e'
export const CONFIG_DIR = resolve(import.meta.dirname, `../../.dev/${INSTANCE}/config`)
/** qBittorrent serves the fixtures itself, next to the interface, so its downloads never leave the container. */
export const LOCAL = 'http://localhost:8080/fixtures'

/** Torrents that really download: qBittorrent fetches the content from its own web server. */
export const harbour = makeTorrent('Harbour.bin', { size: 16000, webSeed: `${LOCAL}/Harbour.bin` })
export const lighthouse = makeTorrent('Lighthouse.bin', { size: 12000, webSeed: `${LOCAL}/Lighthouse.bin` })

type Params = Record<string, string | number | boolean>
async function call(path: string, init?: RequestInit) {
  const res = await fetch(`${BASE_URL}/api/v2/${path}`, init)
  const text = await res.text()
  if (!res.ok) throw new Error(`${path}: ${res.status} ${text}`)
  return res.headers.get('content-type')?.includes('json') && text ? JSON.parse(text) : text
}

export interface Torrent {
  hash: string; name: string; state: string; category: string; tags: string; progress: number; priority: number; comment: string
  save_path: string; dl_limit: number; up_limit: number; ratio_limit: number; seeding_time_limit: number; share_limit_action: string
  auto_tmm: boolean; seq_dl: boolean; f_l_piece_prio: boolean; force_start: boolean; trackers_count: number
}

/** The qBittorrent API as the tests see it, separate from the browser's session. */
export const api = {
  get: (path: string, params: Params = {}) => call(`${path}?${new URLSearchParams(params as Record<string, string>)}`),
  post: (path: string, params: Params = {}) => call(path, { method: 'POST', body: new URLSearchParams(params as Record<string, string>) }),
  prefs: () => api.get('app/preferences'),
  setPrefs: (prefs: Record<string, unknown>) => api.post('app/setPreferences', { json: JSON.stringify(prefs) }),
  torrents: (): Promise<Torrent[]> => api.get('torrents/info'),
  torrent: async (hash: string): Promise<Torrent | undefined> => (await api.get('torrents/info', { hashes: hash }))[0],
  /** Names inside a server folder; empty when it does not exist. */
  dir: async (path: string): Promise<string[]> =>
    (await api.get('app/getDirectoryContent', { dirPath: path, mode: 'all' }).catch(() => [])).map((x: string) => x.split('/').pop()),

  /** Adds a torrent, stopped unless told otherwise, and waits until qBittorrent lists it. */
  async add(torrent: { data: Buffer; name: string; hash: string }, params: Params = {}) {
    const form = new FormData()
    form.set('torrents', new Blob([new Uint8Array(torrent.data)]), `${torrent.name}.torrent`)
    for (const [key, value] of Object.entries({ stopped: true, ...params })) form.set(key, String(value))
    await call('torrents/add', { method: 'POST', body: form })
    await until(async () => await api.torrent(torrent.hash))
  },
}

export async function until(check: () => Promise<unknown>, timeout = 10_000) {
  const end = Date.now() + timeout
  while (!(await check())) {
    if (Date.now() > end) throw new Error(`Gave up waiting for ${check}`)
    await new Promise((done) => setTimeout(done, 50))
  }
}

/** Settings every test starts from. Peer discovery is off: nothing may depend on, or reach, the outside. */
const baseline = {
  refresh_interval: 500, dht: false, pex: false, lsd: false, resolve_peer_countries: false,
  save_path: '/downloads', temp_path_enabled: false, auto_tmm_enabled: false, add_stopped_enabled: false,
  queueing_enabled: false, max_active_downloads: 3, max_active_uploads: 3, max_active_torrents: 5, max_connec: 500, max_ratio_enabled: false,
  confirm_torrent_deletion: true, confirm_torrent_recheck: true, delete_torrent_content_files: false, preallocate_all: false,
  scheduler_enabled: false, schedule_from_hour: 8, schedule_from_min: 0, schedule_to_hour: 20, schedule_to_min: 0, scheduler_days: 0,
  dl_limit: 0, up_limit: 0, alt_dl_limit: 10240, alt_up_limit: 10240, banned_IPs: '', app_instance_name: '', scan_dirs: {},
  rss_processing_enabled: false, rss_auto_downloading_enabled: false, web_ui_port: 8080, web_ui_max_auth_fail_count: 5,
}

/** Empties the instance: torrents with their files, labels, feeds, rules, searches, plugins, tasks, cookies and what the interface remembers. */
export async function reset() {
  await api.setPrefs(baseline)
  await Promise.all([
    api.post('torrents/delete', { hashes: 'all', deleteFiles: true }),
    api.get('torrents/categories').then((x) => api.post('torrents/removeCategories', { categories: Object.keys(x).join('\n') })),
    api.get('torrents/tags').then((x) => api.post('torrents/deleteTags', { tags: x.join(',') })),
    api.get('rss/items').then((x) => Promise.all(Object.keys(x).map((path) => api.post('rss/removeItem', { path })))),
    api.get('rss/rules').then((x) => Promise.all(Object.keys(x).map((ruleName) => api.post('rss/removeRule', { ruleName })))),
    api.get('search/status').then((x) => Promise.all(x.map(({ id }: { id: number }) => api.post('search/delete', { id })))),
    api.get('search/plugins').then(async (x) => {
      const names = x.map((p: { name: string }) => p.name).join('|')
      if (!names) return
      // qBittorrent remembers that a plugin was off even after removing it.
      await api.post('search/enablePlugin', { names, enable: true })
      await api.post('search/uninstallPlugin', { names })
    }),
    api.get('torrentcreator/status').then((x) => Promise.all(x.map(({ taskID }: { taskID: string }) => api.post('torrentcreator/deleteTask', { taskID })))),
    api.post('app/setCookies', { cookies: '[]' }),
    api.post('transfer/setSpeedLimitsMode', { mode: 0 }),
    api.post('transfer/resumeSession'),
  ])
  const saved = Object.keys(await api.get('clientdata/load'))
  if (saved.length) await api.post('clientdata/store', { data: JSON.stringify(Object.fromEntries(saved.map((key) => [key, null]))) })
  await until(async () => !(await api.torrents()).length)
}
