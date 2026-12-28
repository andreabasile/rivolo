import { computed, ref } from 'vue'
import { ApiError, get, post } from '@/lib/api'
import { attempt } from '@/lib/feedback'
import { t } from '@/lib/i18n'

/** Fields of rss/items?withData=true (qBittorrent 5.3, rss_article.cpp and rss_feed.cpp). */
export interface Article {
  id: string; title?: string; date?: string; author?: string; description?: string
  link?: string; torrentURL?: string; isRead?: boolean
}
export interface Feed {
  uid: string; url: string; title: string
  /** missing without withData */
  articles?: Article[]
  isLoading: boolean; hasError: boolean
  /** seconds; missing means the global interval */
  refreshInterval?: number
}
export interface FeedTree { [name: string]: Feed | FeedTree }
/** A feed, or a folder when `feed` is missing. */
export interface FeedNode { path: string; name: string; depth: number; unread: number; feed?: Feed }
export interface Entry { key: string; node: FeedNode; article: Article; time: number }

const SEPARATOR = '\\'
export const joinPath = (parent: string, name: string) => (parent ? parent + SEPARATOR + name : name)
export const parentPath = (path: string) => path.slice(0, Math.max(0, path.lastIndexOf(SEPARATOR)))
export const isInside = (path: string, folder: string) => path === folder || path.startsWith(folder + SEPARATOR)

// A folder may contain a feed called "uid", so the type matters.
const isFeed = (item: Feed | FeedTree): item is Feed => typeof item.uid === 'string'

/** Depth-first list, folders before feeds. Folder counts include everything below. */
export function flatten(tree: FeedTree, parent = '', depth = 0): FeedNode[] {
  return Object.entries(tree)
    .sort(([a, x], [b, y]) => Number(isFeed(x)) - Number(isFeed(y)) || a.localeCompare(b))
    .flatMap(([name, item]) => {
      const node: FeedNode = { path: joinPath(parent, name), name, depth, unread: 0 }
      if (isFeed(item)) return [{ ...node, feed: item, unread: (item.articles ?? []).filter((a) => !a.isRead).length }]
      const children = flatten(item, node.path, depth + 1)
      return [{ ...node, unread: children.reduce((n, c) => n + (c.feed ? c.unread : 0), 0) }, ...children]
    })
}

/** Articles of a feed or folder (null: of every feed), newest first. */
export const listEntries = (all: FeedNode[], source: FeedNode | null): Entry[] =>
  all
    .filter((n) => n.feed && (!source || isInside(n.path, source.path)))
    .flatMap((node) => (node.feed!.articles ?? []).map((article) => (
      { key: `${node.feed!.uid} ${article.id}`, node, article, time: Date.parse(article.date ?? '') || 0 })))
    .sort((a, b) => b.time - a.time)

const tree = ref<FeedTree>({})
export const nodes = computed(() => flatten(tree.value))
export const folders = computed(() => nodes.value.filter((n) => !n.feed))
export const status = ref<'loading' | 'ready' | 'error'>('loading')

const FASTEST = 1500, SLOWEST = 60_000
let interval = FASTEST
let timer: ReturnType<typeof setTimeout> | undefined
let running = false
let generation = 0
/** True until the tree reflects the running mutation. */
export const changing = ref(false)
let changes = 0
let last = ''

async function load() {
  const mine = ++generation
  try {
    const data = await get<FeedTree>('rss/items', { withData: true })
    // A newer request or a mutation made this answer stale.
    if (mine !== generation || changes) return
    const text = JSON.stringify(data)
    interval = text === last ? Math.min(interval * 2, SLOWEST) : FASTEST
    if (text !== last) tree.value = data
    last = text
    status.value = 'ready'
  } catch {
    if (mine === generation && status.value === 'loading') status.value = 'error'
  }
}

async function loop() {
  clearTimeout(timer)
  await load()
  clearTimeout(timer)
  if (running && !document.hidden) timer = setTimeout(loop, interval)
}

export function reload() {
  interval = FASTEST
  return loop()
}

const onVisible = () => document.hidden || void reload()

export function start() {
  running = true
  document.addEventListener('visibilitychange', onVisible)
  void reload()
}
export function stop() {
  running = false
  clearTimeout(timer)
  document.removeEventListener('visibilitychange', onVisible)
}

/** Runs a mutation, reports failures and reloads the tree. */
export async function change(run: () => Promise<unknown>, success?: string) {
  changes++
  changing.value = true
  const ok = await attempt(run, success)
  changes--
  last = ''
  await reload()
  changing.value = changes > 0
  return ok
}

export function markArticlesRead(entries: Entry[]) {
  const unread = entries.filter((e) => !e.article.isRead)
  if (!unread.length) return
  for (const e of unread) e.article.isRead = true
  return change(() => Promise.all(unread.map((e) =>
    post('rss/markAsRead', { itemPath: e.node.path, articleId: e.article.id }))))
}

/** An empty path is the root folder, so it covers every feed. */
export const markAllRead = (path: string) => change(() => post('rss/markAsRead', { itemPath: path }))
export const refreshItem = (path: string) => change(() => post('rss/refreshItem', { itemPath: path }))

/**
 * Renames or moves an item. qBittorrent 5.3 leaves the children of a moved folder registered
 * under their old path, where nothing can reach them, so folders are rebuilt around their feeds.
 * An existing destination folder is merged into, which is also how an interrupted move resumes.
 */
export async function moveItem(node: FeedNode, dest: string) {
  if (node.feed) return post('rss/moveItem', { itemPath: node.path, destPath: dest })
  try {
    await moveFolder(node.path, dest)
  } catch (e) {
    const reason = e instanceof ApiError ? e.message : t('common.networkError')
    throw new ApiError(e instanceof ApiError ? e.status : 0, `${reason.replace(/\.$/, '')}. ${t('rss.moveInterrupted')}`)
  }
}

async function moveFolder(from: string, dest: string) {
  // The tree is read again each round: feeds get renamed to their title when first fetched, and
  // other clients may add some. Removing a folder deletes its feeds, so it must be seen empty.
  for (let round = 0; round < 5; round++) {
    const current = flatten(await get<FeedTree>('rss/items'))
    if (!current.some((n) => n.path === from && !n.feed)) throw new ApiError(409, t('rss.sourceGoneText'))
    const inside = current.filter((n) => n.path !== from && isInside(n.path, from))
    if (round && !inside.some((n) => n.feed)) return post('rss/removeItem', { path: from })
    const folderExists = (path: string) => current.some((n) => n.path === path && !n.feed)
    if (!folderExists(dest)) await post('rss/addFolder', { path: dest })
    // Depth-first order: a subfolder is always created before its content is moved.
    for (const child of inside) {
      const to = dest + child.path.slice(from.length)
      if (child.feed) await post('rss/moveItem', { itemPath: child.path, destPath: to })
      else if (!folderExists(to)) await post('rss/addFolder', { path: to })
    }
  }
  throw new ApiError(409, t('rss.folderNotEmpty'))
}
