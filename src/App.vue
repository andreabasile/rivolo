<script setup lang="ts">
import { computed, onMounted, watch } from 'vue'
import { ArrowDownUp, Menu, Rss, Search } from 'lucide-vue-next'
import ActionsHost from './features/actions/ActionsHost.vue'
import AddHost from './features/add/AddHost.vue'
import LoginPage from './features/system/LoginPage.vue'
import { authenticated } from './lib/api'
import { loadAppPrefs } from './lib/app-prefs'
import { t } from './lib/i18n'
import { offline, startSync, stopSync } from './lib/sync'
import { ui } from './lib/ui-prefs'
import Feedback from './ui/Feedback.vue'

async function connect() {
  try {
    await loadAppPrefs()
    authenticated.value = true
  } catch {
    // 403 already set it to false; on network errors keep trying.
    if (authenticated.value === null) setTimeout(connect, 3000)
  }
}
onMounted(connect)
watch(authenticated, (yes) => {
  if (!yes) return stopSync()
  startSync()
  void loadAppPrefs().catch(() => {})
})

const nav = computed(() => [
  { to: '/', label: t('common.torrents'), icon: ArrowDownUp },
  ...(ui.showSearch ? [{ to: '/search', label: t('common.search'), icon: Search }] : []),
  ...(ui.showRss ? [{ to: '/rss', label: t('common.rss'), icon: Rss }] : []),
  { to: '/more', label: t('common.more'), icon: Menu },
])
</script>

<template>
  <LoginPage v-if="authenticated === false" />
  <div v-else-if="authenticated" class="shell">
    <nav aria-label="Main">
      <RouterLink v-for="item in nav" :key="item.to" :to="item.to">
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
  <Feedback />
</template>

<style scoped>
.shell { min-height: 100dvh; padding-bottom: calc(var(--nav-h) + env(safe-area-inset-bottom)); }
nav { position: fixed; z-index: 10; inset: auto 0 0; display: flex; background: var(--bg); border-top: 1px solid var(--line); padding-bottom: env(safe-area-inset-bottom); }
nav a { flex: 1; display: grid; justify-items: center; align-content: center; gap: 2px; height: var(--nav-h); font-size: 11px; font-weight: 550; color: var(--muted); text-decoration: none; }
nav a.router-link-active { color: var(--brand); }
.offline { padding: var(--s2) var(--s4); text-align: center; background: var(--surface); color: var(--danger); }
@media (min-width: 1024px) {
  .shell { padding: 0 0 0 76px; }
  nav { inset: 0 auto 0 0; width: 76px; flex-direction: column; gap: var(--s1); padding: var(--s4) var(--s2); border-top: 0; border-right: 1px solid var(--line); }
  nav a { flex: none; border-radius: var(--radius); }
  nav a.router-link-active { background: var(--brand-soft); }
}
</style>
