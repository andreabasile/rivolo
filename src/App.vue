<script setup lang="ts">
import { pending } from './lib/feedback'
import { computed, onMounted, onUnmounted, ref, watch, watchEffect } from 'vue'
import { ArrowDownUp, Menu, Rss, Globe } from 'lucide-vue-next'
import { useRoute } from 'vue-router'
import ActionsHost from './features/actions/ActionsHost.vue'
import AddHost from './features/add/AddHost.vue'
import LoginPage from './features/system/LoginPage.vue'
import { power } from './features/system/power'
import PowerPage from './features/system/PowerPage.vue'
import { onShortcut, shortcutsOpen } from './features/system/shortcuts'
import ShortcutsSheet from './features/system/ShortcutsSheet.vue'
import { recordSpeeds } from './lib/speed-history'
import { authenticated } from './lib/api'
import { appPrefs, loadAppPrefs } from './lib/app-prefs'
import { speed } from './lib/format'
import { t } from './lib/i18n'
import { offline, refresh, startSync, stopSync, store } from './lib/sync'
import { syncUiPrefs, ui } from './lib/ui-prefs'
import Feedback from './ui/Feedback.vue'

const unreachable = ref(false)
async function connect() {
  try {
    await loadAppPrefs()
    authenticated.value = true
  } catch {
    // 403 already set it to false; on network errors keep trying.
    if (authenticated.value === null) {
      unreachable.value = true
      setTimeout(connect, 3000)
    }
  }
}
onMounted(connect)
watch(authenticated, (yes, before) => {
  if (!yes) {
    // An open confirmation would stay on top of the login page and block it.
    pending.resolve(null)
    return stopSync()
  }
  startSync()
  void syncUiPrefs()
  if (before === false) void loadAppPrefs().catch(() => {})
})
recordSpeeds()

watchEffect(() => {
  const { session_state: paused, dl_info_speed: down, up_info_speed: up } = store.server
  let title = 'qBittorrent'
  if (appPrefs.value.app_instance_name) title += ` — ${appPrefs.value.app_instance_name}`
  if (authenticated.value && store.ready && power.value === 'on') {
    if (paused) title = `[${t('system.paused')}] ${title}`
    else if (ui.speedInTitle) title = `↓ ${speed(down)} ↑ ${speed(up)} · ${title}`
  }
  document.title = title
})
// Syncing stops in background tabs, which is exactly where the title is read.
const titleTimer = setInterval(() => {
  if (document.hidden && ui.speedInTitle && authenticated.value && power.value === 'on') void refresh()
}, 3000)

addEventListener('keydown', onShortcut)
onUnmounted(() => {
  clearInterval(titleTimer)
  removeEventListener('keydown', onShortcut)
})

const route = useRoute()
/** Screens without a tab of their own belong to More. */
const current = computed(() => {
  const first = `/${route.path.split('/')[1]}`
  return first === '/torrent' ? '/' : ['/', '/search', '/rss'].includes(first) ? first : '/more'
})
const nav = computed(() => [
  { to: '/', label: t('common.torrents'), icon: ArrowDownUp },
  ...(ui.showSearch ? [{ to: '/search', label: t('common.search'), icon: Globe }] : []),
  ...(ui.showRss ? [{ to: '/rss', label: t('common.rss'), icon: Rss }] : []),
  { to: '/more', label: t('common.more'), icon: Menu },
])
</script>

<template>
  <PowerPage v-if="power !== 'on'" />
  <LoginPage v-else-if="authenticated === false" />
  <div v-else-if="authenticated" class="shell">
    <nav :aria-label="t('system.nav')">
      <RouterLink v-for="item in nav" :key="item.to" :to="item.to" :class="{ current: current === item.to }" :aria-current="current === item.to ? 'page' : undefined">
        <component :is="item.icon" aria-hidden="true" /><span>{{ item.label }}</span>
      </RouterLink>
    </nav>
    <main>
      <p v-if="offline" class="offline small" role="status">{{ t('common.offline') }}</p>
      <RouterView />
    </main>
    <ActionsHost />
    <AddHost />
  </div>
  <p v-else class="connecting muted" role="status">{{ t(unreachable ? 'system.connectFailed' : 'system.connecting') }}</p>
  <ShortcutsSheet v-if="shortcutsOpen" />
  <Feedback />
</template>

<style scoped>
.shell { min-height: 100dvh; padding-bottom: calc(var(--nav-h) + env(safe-area-inset-bottom)); }
nav { position: fixed; z-index: 10; inset: auto 0 0; display: flex; background: var(--bg); border-top: 1px solid var(--line); padding-bottom: env(safe-area-inset-bottom); }
nav a { flex: 1; display: grid; justify-items: center; align-content: center; gap: 2px; height: var(--nav-h); font-size: 11px; font-weight: 550; color: var(--muted); text-decoration: none; }
nav a.current { color: var(--brand); }
.offline { padding: var(--s2) var(--s4); text-align: center; background: var(--surface); color: var(--danger); }
/* Appears only when connecting takes noticeably long. */
.connecting { min-height: 100dvh; display: grid; place-items: center; padding: var(--s5); text-align: center; animation: appear var(--fast) 600ms backwards; }
@keyframes appear { from { opacity: 0; } }
@media (min-width: 1024px) {
  .shell { padding: 0 0 0 76px; }
  nav { inset: 0 auto 0 0; width: 76px; flex-direction: column; gap: var(--s1); padding: var(--s4) var(--s2); border-top: 0; border-right: 1px solid var(--line); }
  nav a { flex: none; border-radius: var(--radius); }
  nav a.current { background: var(--brand-soft); }
}
</style>
