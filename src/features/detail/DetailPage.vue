<script setup lang="ts">
import { computed, ref, watch, type Component } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowDown, ArrowUp, Ellipsis, Play, Square, Unplug } from 'lucide-vue-next'
import { openActions, startTorrents, stopTorrents } from '@/features/actions'
import { duration, percent, speed } from '@/lib/format'
import { t } from '@/lib/i18n'
import { useTorrentSpeeds } from '@/lib/speed-history'
import { store } from '@/lib/sync'
import { isErrored, isStopped, tone } from '@/lib/torrent-state'
import Empty from '@/ui/Empty.vue'
import Page from '@/ui/Page.vue'
import Progress from '@/ui/Progress.vue'
import Tabs from '@/ui/Tabs.vue'
import FilesTab from './FilesTab.vue'
import GeneralTab from './GeneralTab.vue'
import PeersTab from './PeersTab.vue'
import TrackersTab from './TrackersTab.vue'
import WebSeedsTab from './WebSeedsTab.vue'

const { hash, tab = '' } = defineProps<{ hash: string; tab?: string }>()
const router = useRouter()
const torrent = computed(() => store.torrents[hash])
const samples = useTorrentSpeeds(() => hash)

const views: Record<string, Component> = { general: GeneralTab, files: FilesTab, trackers: TrackersTab, peers: PeersTab, webseeds: WebSeedsTab }
const tabs = computed(() => [
  { id: 'general', label: t('detail.general') },
  { id: 'files', label: t('detail.files') },
  { id: 'trackers', label: t('detail.trackers') },
  { id: 'peers', label: t('detail.peers') },
  { id: 'webseeds', label: t('detail.webSeeds') },
])
const current = computed({
  get: () => (tab in views ? tab : 'general'),
  set: (id) => void router.replace(`/torrent/${hash}/${id}`),
})

const stopped = computed(() => !!torrent.value && isStopped(torrent.value.state))
const busy = ref(false)
async function toggle() {
  busy.value = true
  await (stopped.value ? startTorrents : stopTorrents)([hash])
  busy.value = false
}
// Remembered so the page can still say which torrent is gone.
const name = ref('')
watch(torrent, (x) => x && (name.value = x.name), { immediate: true })
watch(() => hash, () => (name.value = torrent.value?.name ?? ''))
</script>

<template>
  <Page :title="torrent?.name ?? name" back="/" flush>
    <template v-if="torrent" #actions>
      <button type="button" class="btn ghost toggle" :disabled="busy" :aria-label="t(stopped ? 'detail.start' : 'detail.stop')" @click="toggle">
        <component :is="stopped ? Play : Square" aria-hidden="true" /><span>{{ t(stopped ? 'detail.start' : 'detail.stop') }}</span>
      </button>
      <button type="button" class="icon-btn" :aria-label="t('detail.moreActions')" @click="openActions([hash])"><Ellipsis /></button>
    </template>
    <template v-if="torrent" #sub>
      <div class="status">
        <p class="row num">
          <strong :style="{ color: `var(--${tone(torrent.state)})` }">{{ t(`detail.state_${torrent.state}`) }}</strong>
          <span>{{ percent(torrent.progress) }}</span>
          <span v-if="torrent.dlspeed" class="rate"><ArrowDown :aria-label="t('detail.download')" />{{ speed(torrent.dlspeed) }}</span>
          <span v-if="torrent.upspeed" class="rate"><ArrowUp :aria-label="t('detail.upload')" />{{ speed(torrent.upspeed) }}</span>
          <span v-if="torrent.progress < 1 && torrent.dlspeed" class="muted">{{ t('detail.left', { time: duration(torrent.eta) }) }}</span>
        </p>
        <Progress :value="torrent.progress" :tone="tone(torrent.state)" :label="t('detail.progress')" />
        <p v-if="isErrored(torrent.state)" class="small error">{{ t(`detail.help_${torrent.state}`) }}</p>
      </div>
      <Tabs v-model="current" :tabs :label="t('detail.sections')" />
    </template>

    <div v-if="torrent" class="body"><component :is="views[current]" :key="`${hash}/${current}`" :torrent v-bind="current === 'general' ? { samples } : {}" /></div>
    <Empty v-else-if="store.ready" :icon="Unplug" :title="t('detail.gone')" :text="t('detail.goneText')">
      <RouterLink class="btn primary back" to="/" replace>{{ t('detail.toList') }}</RouterLink>
    </Empty>
    <p v-else class="body muted" role="status">{{ t('common.loading') }}</p>
  </Page>
</template>

<style scoped>
.status { padding: 0 var(--s4) var(--s1); }
.status p { flex-wrap: wrap; gap: 0 var(--s3); margin-bottom: var(--s2); }
.status p.error { margin: var(--s2) 0 0; color: var(--danger); }
strong { font-weight: 600; }
/* Solid, or an outlined square reads as a checkbox. */
.toggle svg.lucide { width: 16px; height: 16px; fill: currentColor; }
.rate { display: inline-flex; align-items: center; gap: 2px; }
.rate svg.lucide { width: 14px; height: 14px; }
.body { padding: var(--s4) var(--s4) var(--s6); }
.back { margin-top: var(--s3); text-decoration: none; }
@media (max-width: 1023px) { .status .row { font-size: 13px; gap: 0 10px; } .toggle { width: var(--tap); padding: 0; } .toggle span { display: none; } }
@media (min-width: 1024px) {
  .status { padding-inline: var(--s5); }
  .body { padding: var(--s4) var(--s5) var(--s6); }
  :deep(.tabs) { padding-inline: var(--s5); }
}
</style>
