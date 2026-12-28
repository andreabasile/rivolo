<script setup lang="ts">
import { bytes, number } from '@/lib/format'
import { t } from '@/lib/i18n'
import { store } from '@/lib/sync'
import Page from '@/ui/Page.vue'
import Facts from './Facts.vue'
import { globalRatio } from './session'

const server = store.server
</script>

<template>
  <Page :title="t('system.statistics')" back="/more">
    <div v-if="store.ready" class="wrap">
      <Facts :title="t('system.userStatistics')" :items="[
        { label: t('system.allTimeUpload'), value: bytes(server.alltime_ul) },
        { label: t('system.allTimeDownload'), value: bytes(server.alltime_dl) },
        { label: t('system.allTimeRatio'), value: globalRatio(server.global_ratio) },
        { label: t('system.sessionWaste'), value: bytes(server.total_wasted_session), hint: t('system.sessionWasteHint') },
        { label: t('system.peers'), value: number(server.total_peer_connections) },
      ]" />
      <Facts :title="t('system.performanceStatistics')" :items="[
        { label: t('system.writeCacheOverload'), value: `${server.write_cache_overload}%` },
        { label: t('system.readCacheOverload'), value: `${server.read_cache_overload}%` },
        { label: t('system.queuedIoJobs'), value: number(server.queued_io_jobs) },
        { label: t('system.averageTimeInQueue'), value: `${number(server.average_time_queue)} μs` },
        { label: t('system.totalQueuedSize'), value: bytes(server.total_queued_size) },
        { label: t('system.requestLatency'), value: `${number(server.request_latency)} μs`, hint: t('system.requestLatencyHint') },
      ]" />
      <Facts :title="t('system.cacheStatistics')" :items="[
        { label: t('system.readCacheHits'), value: `${server.read_cache_hits}%` },
        { label: t('system.totalBufferSize'), value: bytes(server.total_buffers_size) },
      ]" />
      <Facts :title="t('system.trackerStatistics')" :items="[
        { label: t('system.queuedAnnounces'), value: number(server.queued_tracker_announces) },
      ]" />
    </div>
    <p v-else class="muted">{{ t('common.loading') }}</p>
  </Page>
</template>

<style scoped>
.wrap { display: grid; gap: var(--s6); max-width: 920px; }
@media (min-width: 1024px) { .wrap { grid-template-columns: 1fr 1fr; gap: var(--s6) 56px; } }
</style>
