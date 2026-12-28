import { sleep } from '@/lib/sleep'
import { reactive } from 'vue'
import { openAdd } from '@/features/add'
import { get, post } from '@/lib/api'
import { toast } from '@/lib/feedback'
import { t } from '@/lib/i18n'
import { refresh } from '@/lib/sync'
import { logAfter, logMark } from './log'
import { isMagnet, tally, type Tally } from './outcome'
import { plugins } from './plugins'
import type { SearchResult } from './results'

/** Links already sent, so the list can show it. */
export const sent = reactive(new Set<string>())

/** Stored results can outlive the plugin that found them. */
const pluginOf = (r: SearchResult) => plugins.value?.find((p) => p.name === r.engineName)?.name

/** Downloads waiting for their outcome; those sent meanwhile join in, or their counts would mix. */
interface Batch { items: SearchResult[]; refused: Set<string>; mark: number; count: number; result?: Tally; watching?: Promise<void> }
let current: Promise<Batch> | undefined

const openBatch = () => (current ??= (async () => {
  try {
    const [mark, count] = await Promise.all([logMark(), get<number>('torrents/count')])
    return { items: [], refused: new Set<string>(), mark, count: Number(count) }
  } catch (e) {
    current = undefined
    throw e
  }
})())

export async function downloadResults(rows: SearchResult[]) {
  const items = [...new Map(rows.filter((r) => !sent.has(r.fileUrl)).map((r) => [r.fileUrl, r])).values()]
  if (!items.length) return
  for (const r of items) sent.add(r.fileUrl)
  let batch: Batch
  try {
    do batch = await openBatch()
    while (batch.result)
  } catch {
    for (const r of items) sent.delete(r.fileUrl)
    return toast(t('common.networkError'), { error: true })
  }
  batch.items.push(...items)

  const submit = (group: SearchResult[], request: () => Promise<unknown>) =>
    request().catch(() => group.forEach((r) => batch.refused.add(r.fileUrl)))
  // One request per plugin, so that each fetches its own files even if this page is closed.
  const files = new Map<string | undefined, SearchResult[]>()
  for (const r of items) if (!isMagnet(r.fileUrl)) files.set(pluginOf(r), [...(files.get(pluginOf(r)) ?? []), r])
  await Promise.all([...files].map(([downloader, group]) =>
    submit(group, () => post('torrents/add', { urls: group.map((r) => r.fileUrl).join('\n'), downloader }))))
  for (const r of items.filter((x) => isMagnet(x.fileUrl)))
    await submit([r], () => post('search/downloadTorrent', { torrentUrl: r.fileUrl, pluginName: r.engineName }))

  void refresh()
  batch.watching ??= watch(batch)
  // Magnets have an answer at once: do not announce what has already failed.
  await Promise.race([batch.watching, sleep(700)])
  const result = batch.result as Tally | undefined
  if (!result || result.added === batch.items.length)
    toast(items.length === 1 ? t('search.sent', { name: items[0]!.fileName }) : t('search.sentMany', { n: items.length }))
}

/** The replies are always "ok": what really happened is in the log and in the number of torrents. */
async function watch(batch: Batch) {
  let idle = 0, before = -1
  let result: Tally
  // shortcut: torrents added or removed elsewhere meanwhile are counted too; use hashes if the API ever returns them.
  for (;;) {
    try {
      const [log, count] = await Promise.all([logAfter(batch.mark), get<number>('torrents/count')])
      result = tally(batch.items, log, Number(count) - batch.count, batch.refused)
      if (!result.open || idle >= 25) break
      idle = result.open === before ? idle + 1 : 0
      before = result.open
    } catch {
      if (++idle >= 25) return void (current = undefined)
    }
    await sleep(idle || before < 0 ? 1000 : 300)
  }
  batch.result = result
  current = undefined
  report(batch.items, result)
  void refresh()
}

function report(items: SearchResult[], { added, duplicates, failed, failedUrls }: Tally) {
  if (failed) {
    for (const url of failedUrls) sent.delete(url)
    // Some failed without a name: offer all the uncertain ones again.
    if (failed > failedUrls.length) for (const r of items) if (!isMagnet(r.fileUrl)) sent.delete(r.fileUrl)
  }
  if (!failed && !duplicates) return
  if (items.length === 1) return toast(t(failed ? 'search.downloadError' : 'search.duplicate', { name: items[0]!.fileName }), { error: !!failed })
  const parts = [t('search.addedCount', { n: added })]
  if (duplicates) parts.push(t('search.duplicateCount', { n: duplicates }))
  if (failed) parts.push(t('search.failedCount', { n: failed }))
  toast(parts.join(', '), { error: !!failed })
}

export const downloadWithOptions = (rows: SearchResult[]) =>
  openAdd({ links: rows.map((r) => ({ url: r.fileUrl, downloader: pluginOf(r), name: r.fileName })) })
