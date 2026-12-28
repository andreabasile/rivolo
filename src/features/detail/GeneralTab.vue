<script setup lang="ts">
import { computed, ref } from 'vue'
import { get } from '@/lib/api'
import { bytes, date, duration, number, percent, ratio, speed } from '@/lib/format'
import { t } from '@/lib/i18n'
import { isChecking, isErrored, isStopped } from '@/lib/torrent-state'
import type { Torrent } from '@/lib/types'
import FactList, { type Fact } from './FactList.vue'
import LoadState from './LoadState.vue'
import PieceHashes from './PieceHashes.vue'
import PieceMap from './PieceMap.vue'
import SpeedChart from './SpeedChart.vue'
import { isDesktop } from './media'
import { usePoll } from './poll'
import type { Sample } from './speed-history'

interface Properties {
  hash: string; name: string; infohash_v1: string; infohash_v2: string
  time_elapsed: number; seeding_time: number; eta: number; reannounce: number
  nb_connections: number; nb_connections_limit: number
  total_downloaded: number; total_downloaded_session: number; total_uploaded: number; total_uploaded_session: number; total_wasted: number
  dl_speed: number; dl_speed_avg: number; up_speed: number; up_speed_avg: number; dl_limit: number; up_limit: number
  seeds: number; seeds_total: number; peers: number; peers_total: number
  share_ratio: number; popularity: number; availability: number; progress: number
  total_size: number; pieces_num: number; piece_size: number; pieces_have: number
  created_by: string; addition_date: number; last_seen: number; completion_date: number; creation_date: number
  save_path: string; download_path: string; comment: string
  has_metadata: boolean; private: boolean | null
}

const { torrent, samples } = defineProps<{ torrent: Torrent; samples: Sample[] }>()
const info = ref<Properties | null>(null)
const states = ref<number[]>([])
const availability = ref<number[]>([])
const showHashes = ref(false)

const stopped = computed(() => isStopped(torrent.state))
/** Availability only means something while there is still something to fetch from peers. */
const seeking = computed(() => !!info.value?.has_metadata && info.value.progress < 1 && !stopped.value
  && !torrent.state.startsWith('queued') && !isChecking(torrent.state) && !isErrored(torrent.state))

const { failed } = usePoll(async () => {
  const hash = torrent.hash
  info.value = await get<Properties>('torrents/properties', { hash })
  // A complete map does not change, and can be large.
  if (info.value.progress < 1 || !states.value.length || states.value.some((s) => s !== 2)) states.value = await get<number[]>('torrents/pieceStates', { hash })
  if (seeking.value) availability.value = await get<number[]>('torrents/pieceAvailability', { hash })
})

const maxAvailability = computed(() => availability.value.reduce((a, b) => Math.max(a, b), 0))
const showChart = computed(() => (!stopped.value && !torrent.state.startsWith('queued') && !isErrored(torrent.state)) || samples.some((s) => s.down || s.up))

/** duration() reads 100 days as "unknown", which is wrong for elapsed time. */
const elapsed = (s: number) => (s < 8640000 ? duration(s) : t('detail.days', { n: number(Math.floor(s / 86400)) }))
const limit = (n: number) => (n > 0 ? speed(n) : t('common.unlimited'))
const average = (n: number) => (n < 0 ? '–' : speed(n))
const total = (n: number) => (n < 0 ? '–' : number(n))

const transfer = computed((): Fact[] => {
  const p = info.value!
  return [
    { label: t('detail.downloaded'), value: t('detail.thisSession', { a: bytes(p.total_downloaded), b: bytes(p.total_downloaded_session) }) },
    { label: t('detail.uploaded'), value: t('detail.thisSession', { a: bytes(p.total_uploaded), b: bytes(p.total_uploaded_session) }) },
    { label: t('detail.downloadSpeed'), value: t('detail.average', { a: speed(p.dl_speed), b: average(p.dl_speed_avg) }) },
    { label: t('detail.uploadSpeed'), value: t('detail.average', { a: speed(p.up_speed), b: average(p.up_speed_avg) }) },
    { label: t('detail.downloadLimit'), value: limit(p.dl_limit) },
    { label: t('detail.uploadLimit'), value: limit(p.up_limit) },
    { label: t('detail.ratio'), value: ratio(p.share_ratio) },
    { label: t('detail.popularity'), value: ratio(p.popularity), title: t('detail.popularityHint') },
    { label: t('detail.eta'), value: duration(p.eta) },
    { label: t('detail.timeActive'), value: p.seeding_time > 0 ? t('detail.seededFor', { a: elapsed(p.time_elapsed), b: elapsed(p.seeding_time) }) : elapsed(p.time_elapsed) },
    { label: t('detail.seeds'), value: t('detail.ofTotal', { a: number(p.seeds), b: total(p.seeds_total) }) },
    { label: t('detail.peers'), value: t('detail.ofTotal', { a: number(p.peers), b: total(p.peers_total) }) },
    { label: t('detail.connections'), value: t('detail.ofMax', { a: number(p.nb_connections), b: p.nb_connections_limit < 0 ? '∞' : number(p.nb_connections_limit) }) },
    { label: t('detail.wasted'), value: bytes(p.total_wasted) },
    { label: t('detail.reannounceIn'), value: stopped.value ? '–' : duration(p.reannounce) },
    { label: t('detail.lastSeen'), value: p.last_seen > 0 ? date(p.last_seen) : t('detail.never') },
  ]
})
const about = computed((): Fact[] => {
  const p = info.value!
  const na = t('detail.notAvailable')
  return [
    { label: t('common.name'), value: p.name, long: true, copy: true },
    { label: t('detail.totalSize'), value: bytes(p.total_size) },
    { label: t('detail.category'), value: torrent.category || t('detail.noCategory') },
    { label: t('detail.tags'), value: torrent.tags || t('common.none') },
    { label: t('detail.private'), value: p.has_metadata ? t(p.private ? 'common.yes' : 'common.no') : na },
    { label: t('detail.addedOn'), value: date(p.addition_date) },
    { label: t('detail.completedOn'), value: date(p.completion_date) },
    { label: t('detail.createdOn'), value: date(p.creation_date) },
    { label: t('detail.createdBy'), value: p.created_by || '–' },
  ]
})
const places = computed((): Fact[] => {
  const p = info.value!
  const na = t('detail.notAvailable')
  return [
    { label: t('detail.savePath'), value: p.save_path, long: true, copy: true },
    ...(p.download_path ? [{ label: t('detail.downloadPath'), value: p.download_path, long: true, copy: true }] : []),
    { label: t('detail.hashV1'), value: p.infohash_v1 || na, long: true, copy: !!p.infohash_v1 },
    { label: t('detail.hashV2'), value: p.infohash_v2 || na, long: true, copy: !!p.infohash_v2 },
    // For v2 torrents the ID is a shortened hash of its own.
    ...(p.hash !== p.infohash_v1 ? [{ label: t('detail.torrentId'), value: p.hash, long: true, copy: true }] : []),
    { label: t('detail.comment'), value: p.comment || t('common.none'), long: true, links: true },
  ]
})
const pieces = computed(() => {
  const p = info.value!
  return t('detail.piecesHave', { have: number(p.pieces_have), num: number(p.pieces_num), size: bytes(p.piece_size) })
})
</script>

<template>
  <LoadState v-if="!info" :failed />
  <div v-else class="general">
    <div class="column">
      <section v-if="showChart">
        <h2>{{ t('detail.speed') }}</h2>
        <SpeedChart :samples />
      </section>
      <section>
        <div class="row heading">
          <h2 class="grow">{{ t('detail.pieces') }}</h2>
          <button v-if="info.has_metadata" type="button" class="btn ghost hashes" @click="showHashes = true">{{ t('detail.pieceHashes') }}</button>
        </div>
        <template v-if="info.has_metadata">
          <p class="num pieces-text">{{ pieces }}</p>
          <PieceMap :data="states" kind="state" :rows="isDesktop ? 14 : 12" :label="`${pieces}, ${percent(info.progress)}`" />
          <p class="legend small muted">
            <span><i class="have" />{{ t('detail.pieceHave') }}</span>
            <span><i class="active" />{{ t('detail.pieceActive') }}</span>
            <span><i />{{ t('detail.pieceMissing') }}</span>
          </p>
          <template v-if="seeking && availability.length">
            <p class="row availability"><span class="grow">{{ t('detail.availability') }}</span><span class="num">{{ info.availability >= 0 ? number(info.availability, 3) : '–' }}</span></p>
            <PieceMap :data="availability" kind="availability" :rows="4" :label="`${t('detail.availability')} ${number(info.availability, 3)}`" />
            <p class="legend small muted"><span><i />{{ t('detail.noPeers') }}</span><span><i class="available" />{{ t('detail.manyPeers', { n: maxAvailability }) }}</span></p>
          </template>
        </template>
        <p v-else class="muted">{{ t('detail.noMetadata') }}</p>
      </section>
      <section>
        <h2>{{ t('detail.information') }}</h2>
        <FactList :facts="about" />
      </section>
    </div>
    <div class="column">
      <section>
        <h2>{{ t('detail.transfer') }}</h2>
        <FactList :facts="transfer" />
      </section>
      <section>
        <h2>{{ t('detail.location') }}</h2>
        <FactList :facts="places" />
      </section>
    </div>
    <PieceHashes v-if="showHashes" :hash="torrent.hash" @close="showHashes = false" />
  </div>
</template>

<style scoped>
.general, .column { display: grid; gap: var(--s6); align-content: start; min-width: 0; }
section { min-width: 0; }
h2 { margin-bottom: var(--s2); }
.heading { min-height: var(--tap); }
.heading h2 { margin: 0; }
.hashes { margin-right: calc(-1 * var(--s4)); color: var(--brand); }
.pieces-text { margin-bottom: var(--s3); }
.legend { display: flex; flex-wrap: wrap; gap: var(--s1) var(--s4); margin-top: var(--s2); }
.legend span { display: inline-flex; align-items: center; gap: 6px; }
i { width: 9px; height: 9px; background: var(--surface-2); }
i.have { background: var(--done); }
i.active { box-shadow: inset 0 0 0 2px var(--down); }
i.available { background: var(--up); }
.availability { margin: var(--s4) 0 var(--s2); }
@media (min-width: 1024px) {
  .general { grid-template-columns: 1fr 1fr; gap: 64px; max-width: 1240px; }
}
</style>
