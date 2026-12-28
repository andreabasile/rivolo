import { createRouter, createWebHashHistory } from 'vue-router'
import { systemRoutes } from './features/system/routes'
import { closeSheetsOnBack } from './ui/sheets'

// Hash history: qBittorrent serves static files only, with no fallback to index.html.
export const router = createRouter({
  history: createWebHashHistory(),
  scrollBehavior: (_to, _from, saved) => saved ?? { top: 0 },
  routes: [
    { path: '/', component: () => import('./features/torrents/TorrentsPage.vue') },
    { path: '/torrent/:hash/:tab?', component: () => import('./features/detail/DetailPage.vue'), props: true },
    { path: '/search', component: () => import('./features/search/SearchPage.vue') },
    { path: '/rss/:pathMatch(.*)*', component: () => import('./features/rss/RssPage.vue') },
    { path: '/settings/:section?', component: () => import('./features/settings/SettingsPage.vue'), props: true },
    { path: '/creator', component: () => import('./features/creator/CreatorPage.vue') },
    { path: '/more', component: () => import('./features/system/MorePage.vue') },
    ...systemRoutes,
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})
closeSheetsOnBack(router)
