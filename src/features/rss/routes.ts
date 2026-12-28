import type { RouteLocationNormalizedLoaded, RouteLocationRaw } from 'vue-router'
import type { Entry, FeedNode } from './feeds'

/**
 * /rss                       feeds
 * /rss/unread                every unread article
 * /rss/feed/<uid>            articles of a feed; the uid survives renames
 * /rss/folder/<path>         articles of a folder
 * /rss/rules, /rss/rules/<name>
 * ?feed=<uid>&article=<id>   the open article, within any article list
 */
export type View =
  | { kind: 'home' } | { kind: 'unread' } | { kind: 'feed' | 'folder' | 'rule'; id: string } | { kind: 'rules' }

export function parseView(segments: string | string[] | undefined): View {
  const [kind, id] = [segments ?? []].flat()
  if ((kind === 'feed' || kind === 'folder') && id) return { kind, id }
  if (kind === 'rules') return id ? { kind: 'rule', id } : { kind }
  return { kind: kind === 'unread' ? kind : 'home' }
}

const path = (...segments: string[]) => ['/rss', ...segments.map(encodeURIComponent)].join('/')
export const ruleRoute = (name: string) => path('rules', name)
export const folderRoute = (folder: string) => path('folder', folder)
export const sourceRoute = (node: FeedNode | null) =>
  !node ? '/rss/unread' : node.feed ? path('feed', node.feed.uid) : folderRoute(node.path)
export const articleRoute = (route: RouteLocationNormalizedLoaded, entry: Entry): RouteLocationRaw =>
  ({ path: route.path === '/rss' ? '/rss/unread' : route.path, query: { feed: entry.node.feed!.uid, article: entry.article.id } })
