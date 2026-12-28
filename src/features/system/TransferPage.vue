<script setup lang="ts">
import { setAlternativeLimits, toggleSession } from '@/lib/session'
import { computed, ref } from 'vue'
import { ArrowDown, ArrowUp, Pause, Play } from 'lucide-vue-next'
import { appPrefs } from '@/lib/app-prefs'
import { bytes, number, speed } from '@/lib/format'
import { t } from '@/lib/i18n'
import { history } from '@/lib/speed-history'
import { store } from '@/lib/sync'
import Page from '@/ui/Page.vue'
import SpeedChart from '@/ui/SpeedChart.vue'
import Toggle from '@/ui/Toggle.vue'
import Facts from './Facts.vue'
import LimitsSheet from './LimitsSheet.vue'
import { globalRatio } from './session'

const server = store.server
const editing = ref(false)
const limit = (n: number) => (n > 0 ? t('system.limitedTo', { speed: speed(n) }) : t('system.noLimit'))
const directions = computed(() => [
  { key: 'down', label: t('system.download'), icon: ArrowDown, speed: server.dl_info_speed, limit: server.dl_rate_limit },
  { key: 'up', label: t('system.upload'), icon: ArrowUp, speed: server.up_info_speed, limit: server.up_rate_limit },
])
const alternative = computed({ get: () => server.use_alt_speed_limits, set: (on) => void setAlternativeLimits(on) })
const connection = computed(() => {
  const status = ({ connected: 'connected', firewalled: 'firewalled' } as Record<string, string>)[server.connection_status] ?? 'disconnected'
  return { label: t('system.status'), value: t(`system.${status}`), hint: t(`system.${status}Hint`) }
})
const addresses = computed(() => [server.last_external_address_v4, server.last_external_address_v6].filter(Boolean).join('\n'))
</script>

<template>
  <Page :title="t('system.transfer')" back="/more">
    <div v-if="store.ready" class="wrap">
      <p v-if="server.session_state" class="paused row"><Pause aria-hidden="true" /><span class="grow">{{ t('system.pausedNotice') }}</span></p>
      <div class="speeds">
        <div v-for="d in directions" :key="d.key">
          <span class="row muted small"><component :is="d.icon" :class="d.key" aria-hidden="true" />{{ d.label }}</span>
          <strong class="num">{{ speed(d.speed) }}</strong>
          <span class="muted small num">{{ limit(d.limit) }}</span>
        </div>
      </div>
      <SpeedChart :samples="history" />
      <div class="controls">
        <Toggle v-model="alternative" :label="t('system.altLimits')" :hint="t(appPrefs.scheduler_enabled ? 'system.altScheduled' : 'system.altHint')" />
        <div class="row buttons">
          <button type="button" class="btn" @click="editing = true">{{ t('system.editLimits') }}</button>
          <button type="button" class="btn" @click="toggleSession">
            <component :is="server.session_state ? Play : Pause" aria-hidden="true" />{{ t(server.session_state ? 'system.resumeSession' : 'system.pauseSession') }}
          </button>
        </div>
      </div>
      <div class="facts">
        <Facts :title="t('system.connection')" :items="[
          connection,
          { label: t('system.dht'), value: appPrefs.dht === false ? t('system.off') : number(server.dht_nodes) },
          { label: t('system.externalIp'), value: addresses || t('system.unknown') },
          { label: t('system.peers'), value: number(server.total_peer_connections) },
        ]" />
        <div class="col">
          <Facts :title="t('system.thisSession')" :items="[
            { label: t('system.downloaded'), value: bytes(server.dl_info_data) },
            { label: t('system.uploaded'), value: bytes(server.up_info_data) },
          ]" />
          <Facts :title="t('system.allTime')" :items="[
            { label: t('system.downloaded'), value: bytes(server.alltime_dl) },
            { label: t('system.uploaded'), value: bytes(server.alltime_ul) },
            { label: t('system.ratio'), value: globalRatio(server.global_ratio) },
          ]" />
          <Facts :title="t('system.disk')" :items="[{ label: t('system.freeSpace'), value: bytes(server.free_space_on_disk), hint: appPrefs.save_path }]" />
        </div>
      </div>
      <RouterLink to="/statistics" class="more">{{ t('system.allStatistics') }}</RouterLink>
    </div>
    <p v-else class="muted">{{ t('common.loading') }}</p>
    <LimitsSheet v-if="editing" @close="editing = false" />
  </Page>
</template>

<style scoped>
.wrap { display: flex; flex-direction: column; gap: var(--s5); max-width: 920px; }
.paused { padding: var(--s3) 0; border-block: 1px solid var(--line); color: var(--queued); font-weight: 550; }
.speeds { display: grid; grid-template-columns: 1fr 1fr; gap: var(--s4); }
.speeds .row { gap: var(--s1); }
.speeds svg { width: 16px; height: 16px; }
.speeds strong { display: block; font-size: 26px; font-weight: 650; letter-spacing: -0.03em; line-height: 1.3; white-space: nowrap; }
.down { color: var(--down); }
.up { color: var(--up); }
.controls { display: flex; flex-direction: column; gap: var(--s3); padding: var(--s3) 0 var(--s4); border-block: 1px solid var(--line); }
.buttons { flex-wrap: wrap; }
.buttons .btn { flex: 1 1 auto; }
.facts { display: grid; gap: var(--s5); }
.facts .col { gap: var(--s5); }
.facts :deep(dd) { white-space: pre-line; }
.more { align-self: start; min-height: var(--tap); display: inline-flex; align-items: center; }
@media (min-width: 1024px) {
  .facts { grid-template-columns: 1fr 1fr; gap: 56px; }
  .controls { flex-direction: row; align-items: center; justify-content: space-between; gap: var(--s6); padding-block: var(--s3); }
  .controls > * { flex: 1; }
  .buttons { justify-content: flex-end; }
  .buttons .btn { flex: none; }
}
</style>
