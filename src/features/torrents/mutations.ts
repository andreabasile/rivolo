import { post } from '@/lib/api'
import { appPrefs } from '@/lib/app-prefs'
import { ask, attempt } from '@/lib/feedback'
import { t } from '@/lib/i18n'
import { store, refresh } from '@/lib/sync'
import { trackerHost } from './filters'
import { filters, hosts } from './list'

async function run(call: () => Promise<unknown>, success?: string) {
  const ok = await attempt(call, success)
  if (ok) await refresh()
  return ok
}

export const start = (hashes: string[]) =>
  run(() => post('torrents/start', { hashes: hashes.join('|') }), t('torrents.started', { n: hashes.length }))
export const forceStart = (hashes: string[]) =>
  run(() => post('torrents/setForceStart', { hashes: hashes.join('|'), value: true }), t('torrents.forceStarted', { n: hashes.length }))
export const stop = (hashes: string[]) =>
  run(() => post('torrents/stop', { hashes: hashes.join('|') }), t('torrents.stopped', { n: hashes.length }))

/** `withFiles` preselects deleting the files, and applies directly when confirmations are off. */
export async function remove(hashes: string[], withFiles = false) {
  const n = hashes.length
  let deleteFiles = withFiles
  if (appPrefs.value.confirm_torrent_deletion !== false) {
    const answer = await ask({
      title: t('torrents.removeTitle', { n }),
      text: n === 1 ? store.torrents[hashes[0]!]?.name : t('torrents.removeMany', { n }),
      confirm: t('common.remove'), danger: true,
      check: { label: t('torrents.deleteFiles'), value: withFiles || !!appPrefs.value.delete_torrent_content_files },
    })
    if (!answer) return false
    deleteFiles = answer.checked
  }
  return run(() => post('torrents/delete', { hashes: hashes.join('|'), deleteFiles }), t('torrents.removed', { n }))
}

export async function startAll() {
  if (await ask({ title: t('torrents.startAllAsk'), text: t('torrents.startAllText'), confirm: t('torrents.startAll') }))
    await run(() => post('torrents/start', { hashes: 'all' }), t('torrents.allStarted'))
}
export async function stopAll() {
  if (await ask({ title: t('torrents.stopAllAsk'), text: t('torrents.stopAllText'), confirm: t('torrents.stopAll') }))
    await run(() => post('torrents/stop', { hashes: 'all' }), t('torrents.allStopped'))
}
export const pauseSession = () => run(() => post('transfer/pauseSession'))
export const resumeSession = () => run(() => post('transfer/resumeSession'), t('torrents.sessionResumed'))
export const setAltSpeed = (on: boolean) =>
  run(() => post('transfer/setSpeedLimitsMode', { mode: on ? 1 : 0 }), t(on ? 'torrents.altOn' : 'torrents.altOff'))

export async function removeCategories(names: string[], text: string) {
  const title = names.length === 1 ? t('torrents.removeCategoryTitle', { name: names[0]! }) : t('torrents.removeUnusedCategories')
  if (!(await ask({ title, text, confirm: t('common.remove'), danger: true }))) return
  await run(() => post('torrents/removeCategories', { categories: names.join('\n') }), t('torrents.categoriesRemoved', { n: names.length }))
}

export async function addTags() {
  const answer = await ask({
    title: t('torrents.newTag'), confirm: t('common.add'),
    input: { label: t('torrents.tagNames'), placeholder: t('torrents.tagHint') },
  })
  const tags = [...new Set(answer?.value.split(',').map((x) => x.trim()).filter(Boolean))]
  if (tags.length) await run(() => post('torrents/createTags', { tags: tags.join(',') }), t('torrents.tagsAdded', { n: tags.length }))
}
export async function removeTags(names: string[], text: string) {
  const title = names.length === 1 ? t('torrents.removeTagTitle', { name: names[0]! }) : t('torrents.removeUnusedTags')
  if (!(await ask({ title, text, confirm: t('common.remove'), danger: true }))) return
  await run(() => post('torrents/deleteTags', { tags: names.join(',') }), t('torrents.tagsRemoved', { n: names.length }))
}

export async function removeTracker(host: string) {
  const n = hosts.value.get(host)?.size ?? 0
  if (appPrefs.value.confirm_remove_tracker_from_all_torrents !== false && !(await ask({
    title: t('torrents.removeTrackerTitle', { host }), text: t('torrents.removeTrackerText', { n }), confirm: t('common.remove'), danger: true,
  }))) return
  // Read after the question: the list may have changed. The server percent-decodes each URL after splitting on "|".
  const urls = Object.keys(store.trackers).filter((url) => trackerHost(url) === host).map(encodeURIComponent).join('|')
  if (await run(() => post('torrents/removeTrackers', { hash: '*', urls }), t('torrents.trackerRemoved', { host }))) filters.tracker = null
}
