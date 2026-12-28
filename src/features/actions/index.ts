import { ref } from 'vue'
import { post } from '@/lib/api'
import { appPrefs, saveAppPrefs } from '@/lib/app-prefs'
import { ask, attempt } from '@/lib/feedback'
import { t } from '@/lib/i18n'
import { refresh, store } from '@/lib/sync'
import type { Torrent } from '@/lib/types'

/** Hashes the action sheet is open for; ActionsHost.vue renders it. */
export const actionTargets = ref<string[]>([])
export const openActions = (hashes: string[]) => (actionTargets.value = [...hashes])

/** True while act() is working; disables the sheet's save button. */
export const busy = ref(false)

// What the sheet can change. Live values are left out: sync/maindata sends differences only, and would not correct them.
const EDITABLE = ['name', 'magnet_uri', 'comment', 'category', 'tags', 'auto_tmm', 'save_path', 'download_path', 'dl_limit', 'up_limit',
  'ratio_limit', 'seeding_time_limit', 'inactive_seeding_time_limit', 'max_ratio', 'max_seeding_time', 'max_inactive_seeding_time',
  'share_limits_mode', 'share_limit_action'] as const

/** sync/maindata reports edits up to two seconds late, so read the open torrents back directly. */
async function reload(hashes: string[]) {
  const fresh = await post<Torrent[]>('torrents/info', { hashes: hashes.join('|') }).catch(() => [])
  for (const torrent of fresh) {
    const known = store.torrents[torrent.hash]
    if (known) Object.assign(known, Object.fromEntries(EDITABLE.map((key) => [key, torrent[key]])))
  }
}

/** Runs a mutation, confirms it with a toast and brings the store up to date. */
export async function act(run: () => Promise<unknown>, success?: string): Promise<boolean> {
  busy.value = true
  const targets = actionTargets.value
  const ok = await attempt(run, success)
  await refresh()
  if (ok && targets.length) await reload(targets)
  busy.value = false
  return ok
}

export const startTorrents = (hashes: string[]) =>
  act(() => post('torrents/start', { hashes: hashes.join('|') }), t('actions.started', { n: hashes.length }))

export const stopTorrents = (hashes: string[]) =>
  act(() => post('torrents/stop', { hashes: hashes.join('|') }), t('actions.stopped', { n: hashes.length }))

/**
 * Asks first unless qBittorrent is set not to. Resolves to whether the torrents were removed.
 * `deleteFiles` preselects deleting the files, and always asks.
 */
export async function removeTorrents(hashes: string[], options: { deleteFiles?: boolean } = {}): Promise<boolean> {
  if (!hashes.length) return false
  const n = hashes.length
  const saved = !!appPrefs.value.delete_torrent_content_files
  let deleteFiles = false // files are never deleted without asking
  if (options.deleteFiles || appPrefs.value.confirm_torrent_deletion !== false) {
    const answer = await ask({
      title: t('actions.removeTitle', { n }),
      text: hashes.slice(0, 3).map((hash) => store.torrents[hash]?.name ?? hash).join(', ') + (n > 3 ? ` +${n - 3}` : ''),
      check: {
        label: t('actions.removeFiles'),
        value: options.deleteFiles || saved,
        remember: { label: t('actions.rememberChoice'), saved },
      },
      confirm: t('common.remove'),
      danger: true,
    })
    if (!answer) return false
    deleteFiles = answer.checked
    if (answer.remember) await attempt(() => saveAppPrefs({ delete_torrent_content_files: deleteFiles }))
  }
  return act(
    () => post('torrents/delete', { hashes: hashes.join('|'), deleteFiles }),
    t(deleteFiles ? 'actions.removedWithFiles' : 'actions.removed', { n }),
  )
}
