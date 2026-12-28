import type { RouteRecordRaw } from 'vue-router'

/** Secondary screens owned by the system area (statistics, log, cookies, about...). */
export const systemRoutes: RouteRecordRaw[] = [
  { path: '/transfer', component: () => import('./TransferPage.vue') },
  { path: '/statistics', component: () => import('./StatisticsPage.vue') },
  { path: '/log', component: () => import('./LogPage.vue') },
  { path: '/cookies', component: () => import('./CookiesPage.vue') },
  { path: '/about', component: () => import('./AboutPage.vue') },
  { path: '/appearance', component: () => import('./AppearancePage.vue') },
]
