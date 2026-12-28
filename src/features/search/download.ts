import { reactive } from 'vue'
import { openAdd } from '@/features/add'
import { post } from '@/lib/api'
import { attempt, toast } from '@/lib/feedback'
import { t } from '@/lib/i18n'
import { refresh } from '@/lib/sync'
import { logAfter, logMark, poll } from './log'
import { plugins } from './plugins'
import type { SearchResult } from './results'

const WARNING = 4

/** Links already sent, so the list can show it. */
export const sent = reactive(new Set<string>())

/** Stored results can outlive the plugin that found them. */
const pluginOf = (r: SearchResult) => plugins.value?.find((p) => p.name === r.engineName)?.name

export async function downloadResult(r: SearchResult) {
  if (sent.has(r.fileUrl)) return
  sent.add(r.fileUrl)
  const magnet = /^magnet:/i.test(r.fileUrl)
  const plugin = pluginOf(r)
  let mark = -1
  const ok = await attempt(async () => {
    mark = await logMark()
    if (plugin) await post('search/downloadTorrent', { torrentUrl: r.fileUrl, pluginName: plugin })
    else await post('torrents/add', { urls: r.fileUrl })
  })
  if (!ok) return void sent.delete(r.fileUrl)

  // The reply is always "ok"; failures and duplicates only reach the log.
  const outcome = async () => (await logAfter(mark).catch(() => [])).find((e) =>
    e.message.includes(r.fileUrl) && (magnet || e.type === WARNING))
  let problem = await outcome()
  if (!problem) toast(t('search.sent', { name: r.fileName }))
  void refresh()
  if (!magnet) problem ??= await poll(20, outcome)
  if (!problem) return
  if (problem.type === WARNING) sent.delete(r.fileUrl)
  toast(t(problem.type === WARNING ? 'search.downloadError' : 'search.duplicate', { name: r.fileName }), { error: problem.type === WARNING })
}

export const downloadWithOptions = (r: SearchResult) => openAdd({ urls: r.fileUrl, downloader: pluginOf(r) })
