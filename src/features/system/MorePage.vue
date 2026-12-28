<script setup lang="ts">
import type { Component } from 'vue'
import { computed } from 'vue'
import { ChartNoAxesColumn, Cookie, FilePlus, Gauge, Info, Keyboard, LogOut, Magnet, Palette, Pause, Play, Power, ScrollText, Settings } from 'lucide-vue-next'
import { useRouter } from 'vue-router'
import { authenticated, get, post } from '@/lib/api'
import { attempt, toast } from '@/lib/feedback'
import { speed } from '@/lib/format'
import { t } from '@/lib/i18n'
import { store } from '@/lib/sync'
import { ui } from '@/lib/ui-prefs'
import MenuItem from '@/ui/MenuItem.vue'
import Page from '@/ui/Page.vue'
import { magnetProblem, registerMagnet } from './magnet'
import { shutDown } from './power'
import { toggleSession } from '@/lib/session'
import { shortcutsOpen } from './shortcuts'

interface Row { label: string; icon: Component; to?: string; run?: () => void; value?: string; hint?: string; danger?: boolean; disabled?: boolean; desktop?: boolean }
const router = useRouter()
const problem = magnetProblem()

async function logout() {
  if (!await attempt(() => post('auth/logout'))) return
  try {
    // qBittorrent can let trusted addresses in without a password; a login page would be a lie then.
    await get('app/version')
    toast(t('system.loginNotNeeded'))
  } catch {
    authenticated.value = false
  }
}

const groups = computed<{ title: string; rows: Row[] }[]>(() => [
  { title: t('system.activity'), rows: [
    { label: t('system.transfer'), icon: Gauge, to: '/transfer', value: store.ready ? `↓ ${speed(store.server.dl_info_speed)}  ↑ ${speed(store.server.up_info_speed)}` : '' },
    { label: t('system.statistics'), icon: ChartNoAxesColumn, to: '/statistics' },
    ...(ui.showLog ? [{ label: t('system.log'), icon: ScrollText, to: '/log' }] : []),
  ] },
  { title: t('system.preferences'), rows: [
    { label: t('system.settings'), icon: Settings, to: '/settings' },
    { label: t('system.appearance'), icon: Palette, to: '/appearance' },
  ] },
  { title: t('system.tools'), rows: [
    { label: t('system.createTorrent'), icon: FilePlus, to: '/creator' },
    { label: t('system.cookies'), icon: Cookie, to: '/cookies' },
    { label: t('system.magnet'), icon: Magnet, run: registerMagnet, hint: t(problem ?? 'system.magnetHint'), disabled: !!problem },
    { label: t('system.shortcuts'), icon: Keyboard, run: () => (shortcutsOpen.value = true), desktop: true },
  ] },
  { title: 'qBittorrent', rows: [
    { label: t('system.about'), icon: Info, to: '/about' },
    store.server.session_state
      ? { label: t('system.resumeSession'), icon: Play, run: toggleSession, hint: t('system.pausedNotice') }
      : { label: t('system.pauseSession'), icon: Pause, run: toggleSession, hint: t('system.pauseHint') },
    { label: t('system.logout'), icon: LogOut, run: logout },
    { label: t('system.shutdown'), icon: Power, run: shutDown, danger: true },
  ] },
])
</script>

<template>
  <Page :title="t('common.more')">
    <div class="wrap">
      <section v-for="group in groups" :key="group.title">
        <h3>{{ group.title }}</h3>
        <div class="list">
          <div v-for="row in group.rows" :key="row.label" :class="{ desktop: row.desktop }">
            <MenuItem :label="row.label" :icon="row.icon" :value="row.value" :hint="row.hint" :danger="row.danger" :disabled="row.disabled" :chevron="!!row.to" class="num" @click="row.to ? router.push(row.to) : row.run!()" />
          </div>
        </div>
      </section>
    </div>
  </Page>
</template>

<style scoped>
.wrap { display: grid; gap: var(--s5); max-width: 920px; }
.desktop { display: none; }
@media (min-width: 1024px) {
  .wrap { grid-template-columns: 1fr 1fr; gap: var(--s6) 56px; }
  .desktop { display: block; }
}
</style>
