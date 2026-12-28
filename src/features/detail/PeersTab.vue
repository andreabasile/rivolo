<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { ArrowDown, ArrowUp, Ban, ChevronRight, Copy, ListChecks, Plus } from 'lucide-vue-next'
import { get, post } from '@/lib/api'
import { ask, attempt, copy, toast } from '@/lib/feedback'
import { bytes, percent, speed } from '@/lib/format'
import { lang, t } from '@/lib/i18n'
import { store } from '@/lib/sync'
import { isStopped } from '@/lib/torrent-state'
import type { Torrent } from '@/lib/types'
import MenuItem from '@/ui/MenuItem.vue'
import Sheet from '@/ui/Sheet.vue'
import FactList from './FactList.vue'
import ListHead from './ListHead.vue'
import LoadState from './LoadState.vue'
import SelectionBar from './SelectionBar.vue'
import VirtualList from './VirtualList.vue'
import { isDesktop } from '@/lib/media'
import { mergePeers, sortPeers, type Peer, type PeerSort, type PeersData } from './peers'
import { usePoll } from './poll'
import { useSelection } from './selection'

const { torrent } = defineProps<{ torrent: Torrent }>()
const peers = shallowRef(new Map<string, Peer>())
const showCountry = ref(true)
let rid = 0
const { loaded, failed, reload } = usePoll(async () => {
  const data = await get<PeersData>('sync/torrentPeers', { hash: torrent.hash, rid })
  rid = data.rid
  if (data.show_flags !== undefined) showCountry.value = data.show_flags
  peers.value = mergePeers(peers.value, data)
}, () => store.server.refresh_interval || 1500)

const sort = ref<{ key: PeerSort; desc: boolean }>({ key: 'dl_speed', desc: true })
const rows = computed(() => sortPeers([...peers.value.values()], sort.value.key, sort.value.desc))

const regions = computed(() => new Intl.DisplayNames(lang.value, { type: 'region', fallback: 'none' }))
function country(peer: Peer) {
  if (!/^[a-z]{2}$/i.test(peer.country_code ?? '')) return peer.country ?? ''
  return regions.value.of(peer.country_code!.toUpperCase()) ?? peer.country ?? ''
}
const host = (peer: Peer) => peer.host_name || peer.ip || peer.i2p_dest || peer.id
const client = (peer: Peer) => peer.client || t('detail.connecting')
const columns = computed(() => [
  { id: 'ip' as const, label: t('detail.address') },
  { id: 'country' as const, label: t('detail.country') },
  { id: 'client' as const, label: t('detail.client') },
  { id: 'connection' as const, label: t('detail.connection'), wide: true },
  { id: 'flags' as const, label: t('detail.flags') },
  { id: 'progress' as const, label: t('detail.progress'), end: true },
  { id: 'dl_speed' as const, label: t('detail.download'), end: true },
  { id: 'up_speed' as const, label: t('detail.upload'), end: true },
  { id: 'downloaded' as const, label: t('detail.downloaded'), end: true },
  { id: 'uploaded' as const, label: t('detail.uploaded'), end: true },
  { id: 'relevance' as const, label: t('detail.relevance'), end: true, wide: true },
  { id: 'contribution' as const, label: t('detail.contribution'), end: true, wide: true },
])

const { selecting, selected, count, toggle, stop } = useSelection<string>()
const targets = ref<string[]>([])
const target = computed(() => (targets.value.length === 1 ? peers.value.get(targets.value[0]!) : undefined))
const facts = computed(() => {
  const p = target.value!
  return [
    { label: t('detail.address'), value: p.ip || p.i2p_dest || p.id, long: !p.ip },
    ...(p.port ? [{ label: t('detail.port'), value: String(p.port) }] : []),
    ...(p.host_name ? [{ label: t('detail.hostName'), value: p.host_name, long: true }] : []),
    ...(showCountry.value ? [{ label: t('detail.country'), value: country(p) || t('detail.unknown') }] : []),
    { label: t('detail.client'), value: client(p) },
    { label: t('detail.peerId'), value: p.peer_id_client || '–' },
    { label: t('detail.connection'), value: p.connection || '–' },
    { label: t('detail.progress'), value: percent(p.progress) },
    { label: t('detail.downloadSpeed'), value: speed(p.dl_speed) },
    { label: t('detail.uploadSpeed'), value: speed(p.up_speed) },
    { label: t('detail.downloaded'), value: bytes(p.downloaded) },
    { label: t('detail.uploaded'), value: bytes(p.uploaded) },
    { label: t('detail.relevance'), value: percent(p.relevance), title: t('detail.relevanceHint') },
    { label: t('detail.contribution'), value: percent(p.contribution), title: t('detail.contributionHint') },
    ...(p.flags ? [{ label: t('detail.flags'), value: flags(p), long: true }] : []),
    ...(p.files ? [{ label: t('detail.files'), value: p.files, long: true }] : []),
  ]
})
const FLAGS = 'dDuUK?OSIHXLEePh'
/** Explained here, not with flags_desc, which follows the server's language. */
const flags = (p: Peer) => p.flags.split(' ').map((f) => `${f} = ${FLAGS.includes(f) ? t(`detail.flag${FLAGS.indexOf(f)}`) : f}`).join('\n')

async function add() {
  const answer = await ask({
    title: t('detail.addPeers'), confirm: t('common.add'),
    input: { label: t('detail.addPeersLabel'), multiline: true, placeholder: '192.0.2.1:6881\n[2001:db8::1]:6881' },
  })
  const list = answer?.value.trim().split(/\s+/).join('|')
  if (!list) return
  await attempt(async () => {
    const result = await post<Record<string, { added: number; failed: number }>>('torrents/addPeers', { hashes: torrent.hash, peers: list })
    const { added = 0, failed = 0 } = result[torrent.hash] ?? {}
    toast(t('detail.peersAdded', { added, failed }), { error: !added })
  })
  await reload()
}
async function ban(ids: string[]) {
  targets.value = []
  const answer = await ask({ title: t('detail.banTitle', { n: ids.length }), text: `${ids.join('\n')}\n${t('detail.banText')}`, confirm: t('detail.ban'), danger: true })
  if (!answer || !(await attempt(() => post('transfer/banPeers', { peers: ids.join('|') }), t('detail.banned', { n: ids.length })))) return
  stop()
  await reload()
}
function copyIds(ids: string[]) {
  void copy(ids.join('\n'))
  targets.value = []
  stop()
}
</script>

<template>
  <LoadState v-if="!loaded" :failed @retry="reload" />
  <div v-else class="peers" :class="{ selecting }">
    <div class="row tools">
      <button type="button" class="btn" @click="add"><Plus aria-hidden="true" />{{ t('common.add') }}</button>
      <span class="grow muted small num">{{ t('detail.nPeers', { n: rows.length }) }}</span>
      <button v-if="rows.length" type="button" class="icon-btn" :aria-label="t('detail.select')" :title="t('detail.select')" :aria-pressed="selecting" @click="selecting ? stop() : (selecting = true)"><ListChecks /></button>
    </div>
    <p v-if="!rows.length" class="muted none">{{ t(isStopped(torrent.state) ? 'detail.noPeersStopped' : 'detail.noPeersYet') }}</p>
    <template v-else>
      <ListHead v-model="sort" :columns :indent="selecting" />
      <VirtualList v-slot="{ item: peer }" :items="rows" :row-height="isDesktop ? 38 : 66" :item-key="(peer) => peer.id">
        <div class="outer">
          <label v-if="selecting" class="check"><input type="checkbox" :checked="selected.has(peer.id)" :aria-label="peer.id" @change="toggle([peer.id])"></label>
          <button type="button" class="line num" :class="{ idle: !peer.client }" @click="selecting ? toggle([peer.id]) : (targets = [peer.id])">
            <template v-if="isDesktop">
              <span class="truncate" :title="peer.id">{{ host(peer) }}<span v-if="peer.port" class="muted">:{{ peer.port }}</span></span>
              <span class="truncate" :title="country(peer)">{{ showCountry ? country(peer) : '' }}</span>
              <span class="truncate" :title="peer.client">{{ client(peer) }}</span>
              <span class="truncate wide">{{ peer.connection }}</span>
              <span class="truncate" :title="peer.flags && flags(peer)">{{ peer.flags }}</span>
              <span class="end">{{ percent(peer.progress) }}</span>
              <span class="end down">{{ peer.dl_speed ? speed(peer.dl_speed) : '' }}</span>
              <span class="end up">{{ peer.up_speed ? speed(peer.up_speed) : '' }}</span>
              <span class="end">{{ bytes(peer.downloaded) }}</span>
              <span class="end">{{ bytes(peer.uploaded) }}</span>
              <span class="end wide">{{ percent(peer.relevance) }}</span>
              <span class="end wide">{{ percent(peer.contribution) }}</span>
            </template>
            <template v-else>
              <span class="grow">
                <span class="truncate top">{{ client(peer) }}</span>
                <span class="truncate small muted top">{{ [showCountry && country(peer), host(peer)].filter(Boolean).join(' · ') }}</span>
              </span>
              <span class="figures small">
                <span class="muted">{{ percent(peer.progress) }}</span>
                <span v-if="peer.dl_speed" class="down"><ArrowDown :aria-label="t('detail.download')" />{{ speed(peer.dl_speed) }}</span>
                <span v-else-if="peer.up_speed" class="up"><ArrowUp :aria-label="t('detail.upload')" />{{ speed(peer.up_speed) }}</span>
              </span>
              <ChevronRight class="muted go" aria-hidden="true" />
            </template>
          </button>
        </div>
      </VirtualList>
    </template>
  </div>

  <SelectionBar v-if="selecting" :count @close="stop" @all="toggle(rows.map((p) => p.id))" @actions="targets = [...selected]" />
  <Sheet v-if="targets.length" :title="targets.length === 1 ? targets[0]! : t('detail.nPeers', { n: targets.length })" @close="targets = []">
    <MenuItem :icon="Copy" :label="t('detail.copyAddress')" @click="copyIds(targets)" />
    <MenuItem :icon="Ban" :label="t('detail.banPermanently')" danger @click="ban(targets)" />
    <template v-if="targets.length === 1">
      <h3 class="group">{{ t('detail.details') }}</h3>
      <FactList v-if="target" :facts />
      <p v-else class="muted">{{ t('detail.peerLeft') }}</p>
    </template>
  </Sheet>
</template>

<style scoped>
.selecting { padding-bottom: 64px; }
.tools { margin-bottom: var(--s2); }
.none { padding: var(--s4) 0; }
.outer { display: flex; align-items: center; height: 100%; border-bottom: 1px solid var(--line); }
.check { display: grid; place-items: center; align-self: stretch; padding-right: var(--s3); }
.check input { width: 20px; height: 20px; accent-color: var(--brand); }
.line { flex: 1; min-width: 0; height: 100%; display: flex; align-items: center; gap: var(--s3); text-align: left; }
.line.idle { color: var(--muted); }
.top { display: block; }
.figures { display: grid; justify-items: end; flex: none; }
.figures span { display: inline-flex; align-items: center; gap: 2px; }
.figures svg.lucide { width: 13px; height: 13px; }
.down { color: var(--down); }
.up { color: var(--up); }
.go { margin-left: -4px; }
.group { margin-top: var(--s4); }
@media (min-width: 1024px) {
  .peers { --cols: minmax(165px, 1.3fr) minmax(0, 0.8fr) minmax(0, 1.2fr) 70px 66px 76px 76px 76px 76px; }
  .line { display: grid; grid-template-columns: var(--cols); }
  .end { text-align: right; }
  .check input { width: 16px; height: 16px; }
  .check { padding-right: var(--s4); }
}
@media (min-width: 1280px) { .peers { --cols: minmax(0, 1.3fr) minmax(0, 0.8fr) minmax(0, 1.2fr) 72px 80px 74px 84px 84px 84px 84px 74px 84px; } }
@media (max-width: 1279px) { .wide { display: none; } }
@media (hover: hover) { .outer:hover { background: var(--surface); } }
</style>
