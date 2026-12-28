<script setup lang="ts">
import { computed, ref } from 'vue'
import { ChevronRight, Copy, ListChecks, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-vue-next'
import { get, post } from '@/lib/api'
import { ask, attempt, copy, toast } from '@/lib/feedback'
import { date, duration, number } from '@/lib/format'
import { t } from '@/lib/i18n'
import { refresh, store } from '@/lib/sync'
import { isStopped } from '@/lib/torrent-state'
import type { Torrent } from '@/lib/types'
import MenuItem from '@/ui/MenuItem.vue'
import Sheet from '@/ui/Sheet.vue'
import FactList from './FactList.vue'
import LoadState from './LoadState.vue'
import SelectionBar from './SelectionBar.vue'
import TrackerForm from './TrackerForm.vue'
import { usePoll } from './poll'
import { useSelection } from './selection'

interface Announce {
  status: number; msg: string; updating?: boolean
  num_peers: number; num_seeds: number; num_leeches: number; num_downloaded: number
  next_announce?: number; min_announce?: number
}
interface Tracker extends Announce { url: string; tier: number; endpoints?: (Announce & { name: string; bt_version: number })[] }

const { torrent } = defineProps<{ torrent: Torrent }>()
const all = ref<Tracker[]>([])
const { loaded, failed, reload } = usePoll(async () => {
  all.value = await get<Tracker[]>('torrents/trackers', { hash: torrent.hash })
}, () => store.server.refresh_interval || 1500)

/** DHT, PeX and LSD come first, as "** [DHT] **". */
const isBuiltIn = (tracker: Tracker) => tracker.url.startsWith('** [')
const sources = computed(() => all.value.filter(isBuiltIn).map((x) => ({ ...x, name: x.url.replace(/[*[\] ]/g, '') })))
const trackers = computed(() => all.value.filter((x) => !isBuiltIn(x)))

const { selecting, selected, count, toggle, stop } = useSelection<string>()
const targetUrls = ref<string[]>([])
/** Looked up again at every poll, so an open sheet stays live. */
const target = computed(() => (targetUrls.value.length === 1 ? trackers.value.find((x) => x.url === targetUrls.value[0]) : undefined))
const editing = ref<Tracker | null>(null)
const stopped = computed(() => isStopped(torrent.state))

const statusText = (x: Announce) => t(x.updating ? 'detail.trackerUpdating' : `detail.tracker${x.status}`)
const statusColour = (x: Announce) => (x.status === 2 ? 'var(--down)' : x.status >= 4 ? 'var(--danger)' : 'var(--muted)')
const amount = (n: number) => (n < 0 ? '–' : number(n))
function countdown(at?: number) {
  const left = (at ?? 0) - Date.now() / 1000
  return left > 0 ? duration(left) : '–'
}
const facts = (x: Announce) => [
  { label: t('detail.status'), value: statusText(x) },
  ...(x.msg ? [{ label: t('detail.message'), value: x.msg, long: true }] : []),
  { label: t('detail.seeds'), value: amount(x.num_seeds) },
  { label: t('detail.leeches'), value: amount(x.num_leeches) },
  { label: t('detail.peers'), value: amount(x.num_peers) },
  { label: t('detail.timesDownloaded'), value: amount(x.num_downloaded) },
  { label: t('detail.nextAnnounce'), value: countdown(x.next_announce), title: date(x.next_announce ?? 0) },
  { label: t('detail.minAnnounce'), value: countdown(x.min_announce), title: date(x.min_announce ?? 0) },
]

/** The server percent-decodes each URL after splitting on "|". */
const encode = (urls: string[]) => urls.map(encodeURIComponent).join('|')
async function run(action: () => Promise<unknown>, success?: string) {
  if (!(await attempt(action, success))) return false
  targetUrls.value = []
  editing.value = null
  stop()
  await Promise.all([reload(), refresh()])
  return true
}
async function add(value = ''): Promise<void> {
  const answer = await ask({
    title: t('detail.addTrackers'), confirm: t('common.add'),
    input: { label: t('detail.addTrackersLabel'), multiline: true, value, placeholder: 'udp://tracker.example.org:1337/announce' },
  })
  // qBittorrent drops what it cannot parse without saying so.
  const wrong = answer?.value.split('\n').map((line) => line.trim()).find((line) => line && !/^(https?|udp|wss?):\/\/[^\s/]+/i.test(line))
  if (wrong) {
    toast(t('detail.trackerInvalid', { url: wrong }), { error: true })
    return add(answer!.value)
  }
  if (answer?.value.trim()) await run(() => post('torrents/addTrackers', { hash: torrent.hash, urls: answer.value.trim() }), t('detail.trackersAdded'))
}
const reannounce = (urls?: string[]) =>
  run(() => post('torrents/reannounce', { hashes: torrent.hash, urls: urls && encode(urls) }), t('detail.reannounced'))
const save = (url: string, tier: number) =>
  run(() => post('torrents/editTracker', { hash: torrent.hash, url: editing.value!.url, newUrl: url, tier }), t('detail.trackerSaved'))
async function remove(urls: string[]) {
  targetUrls.value = []
  const answer = await ask({ title: t('detail.removeTrackers', { n: urls.length }), text: urls.join('\n'), confirm: t('common.remove'), danger: true })
  if (answer) await run(() => post('torrents/removeTrackers', { hash: torrent.hash, urls: encode(urls) }), t('detail.trackersRemoved', { n: urls.length }))
}
function edit(tracker: Tracker) {
  editing.value = tracker
  targetUrls.value = []
}
function copyUrls(urls: string[]) {
  void copy(urls.join('\n'))
  targetUrls.value = []
  stop()
}
</script>

<template>
  <LoadState v-if="!loaded" :failed @retry="reload" />
  <div v-else :class="{ selecting }">
    <div class="row tools">
      <button type="button" class="btn" @click="add()"><Plus aria-hidden="true" />{{ t('common.add') }}</button>
      <button type="button" class="btn" :disabled="stopped || !trackers.length" :title="stopped ? t('detail.startToAnnounce') : undefined" @click="reannounce()"><RefreshCw aria-hidden="true" />{{ t('detail.reannounceAll') }}</button>
      <span class="grow" />
      <button v-if="trackers.length" type="button" class="icon-btn" :aria-label="t('detail.select')" :title="t('detail.select')" :aria-pressed="selecting" @click="selecting ? stop() : (selecting = true)"><ListChecks /></button>
    </div>

    <p v-if="!trackers.length" class="muted none">{{ t('detail.noTrackers') }}</p>
    <template v-else>
      <div class="head" aria-hidden="true">
        <span>{{ t('detail.tracker') }}</span><span>{{ t('detail.status') }}</span><span class="end">{{ t('detail.tier') }}</span><span class="end">{{ t('detail.seeds') }}</span><span class="end">{{ t('detail.leeches') }}</span><span class="end">{{ t('detail.peers') }}</span><span class="end">{{ t('detail.timesDownloaded') }}</span><span class="end">{{ t('detail.nextAnnounce') }}</span>
      </div>
      <ul class="list">
        <li v-for="x in trackers" :key="x.url">
          <label v-if="selecting" class="check"><input type="checkbox" :checked="selected.has(x.url)" :aria-label="x.url" @change="toggle([x.url])"></label>
          <button type="button" class="line num" @click="selecting ? toggle([x.url]) : (targetUrls = [x.url])">
            <span class="url"><span class="break">{{ x.url }}</span><span v-if="x.msg" class="small muted break message">{{ x.msg }}</span></span>
            <span class="status" :style="{ color: statusColour(x) }">{{ statusText(x) }}</span>
            <span class="end wide">{{ x.tier }}</span><span class="end wide">{{ amount(x.num_seeds) }}</span><span class="end wide">{{ amount(x.num_leeches) }}</span><span class="end wide">{{ amount(x.num_peers) }}</span><span class="end wide">{{ amount(x.num_downloaded) }}</span><span class="end wide">{{ countdown(x.next_announce) }}</span>
            <span class="small muted narrow">{{ t('detail.trackerSummary', { tier: x.tier, seeds: amount(x.num_seeds), leeches: amount(x.num_leeches) }) }}</span>
            <ChevronRight class="go" aria-hidden="true" />
          </button>
        </li>
      </ul>
    </template>

    <section v-if="sources.length">
      <h3>{{ t('detail.otherSources') }}</h3>
      <ul class="list">
        <li v-for="x in sources" :key="x.url" class="source num">
          <span class="grow"><span>{{ x.name }}</span> <span class="muted small">{{ t(`detail.about${x.name}`) }}</span><span v-if="x.msg" class="muted small message">{{ x.msg }}</span></span>
          <span class="small muted counts">{{ t('detail.sourceSummary', { seeds: x.num_seeds, leeches: x.num_leeches }) }}</span>
          <span class="status" :style="{ color: statusColour(x) }">{{ statusText(x) }}</span>
        </li>
      </ul>
    </section>
  </div>

  <SelectionBar v-if="selecting" :count @close="stop" @all="toggle(trackers.map((x) => x.url))" @actions="targetUrls = [...selected]" />
  <Sheet v-if="targetUrls.length" :title="target ? t('detail.tracker') : t('detail.nTrackers', { n: targetUrls.length })" @close="targetUrls = []">
    <p v-if="target" class="break url-full">{{ target.url }}</p>
    <MenuItem :icon="RefreshCw" :label="t('detail.reannounce')" :hint="stopped ? t('detail.startToAnnounce') : undefined" :disabled="stopped" @click="reannounce(targetUrls)" />
    <MenuItem v-if="target" :icon="Pencil" :label="t('common.edit')" @click="edit(target)" />
    <MenuItem :icon="Copy" :label="t('detail.copyUrl')" @click="copyUrls(targetUrls)" />
    <MenuItem :icon="Trash2" :label="t('common.remove')" danger @click="remove(targetUrls)" />
    <template v-if="target">
      <h3 class="group">{{ t('detail.details') }}</h3>
      <FactList :facts="[{ label: t('detail.tier'), value: target.tier }, ...facts(target)]" />
      <template v-for="endpoint in target.endpoints" :key="`${endpoint.name} ${endpoint.bt_version}`">
        <h3 class="group break">{{ t('detail.endpoint', { name: endpoint.name, version: endpoint.bt_version }) }}</h3>
        <FactList :facts="facts(endpoint)" />
      </template>
    </template>
  </Sheet>
  <TrackerForm v-if="editing" :url="editing.url" :tier="editing.tier" @close="editing = null" @save="save" />
</template>

<style scoped>
.selecting { padding-bottom: 64px; }
.tools { margin-bottom: var(--s2); }
@media (max-width: 359px) { .tools .btn svg { display: none; } }
.none { padding: var(--s4) 0; }
.head { display: none; }
li { display: flex; align-items: center; }
.check { display: grid; place-items: center; align-self: stretch; padding-right: var(--s3); }
.check input { width: 20px; height: 20px; accent-color: var(--brand); }
.line { flex: 1; min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr) 20px; gap: 2px var(--s2); padding: var(--s3) 0; text-align: left; }
.line > * { grid-column: 1; }
.message { display: block; }
.status { font-weight: 550; font-size: 13px; }
.go { grid-column: 2; grid-row: 1 / span 4; align-self: center; color: var(--muted); }
.wide { display: none; }
section { margin-top: var(--s6); }
.source { display: grid; grid-template-columns: 1fr auto; gap: 0 var(--s3); padding: var(--s2) 0; }
.counts { grid-row: 2; }
.url-full { margin-bottom: var(--s2); }
.group { margin-top: var(--s5); }
@media (min-width: 1024px) {
  .head, .line { display: grid; grid-template-columns: minmax(0, 1fr) 130px 50px 70px 70px 70px 90px 110px 20px; gap: var(--s3); align-items: center; }
  .head { min-height: 34px; border-bottom: 1px solid var(--line); font-size: 12px; font-weight: 550; color: var(--muted); }
  .selecting .head { padding-left: 32px; }
  .line { padding: 10px 0; }
  .line > *, .go { grid-column: auto; grid-row: auto; }
  .wide { display: block; }
  .narrow { display: none; }
  .end { text-align: right; }
  .check input { width: 16px; height: 16px; }
  .check { padding-right: var(--s4); }
  .source { grid-template-columns: 1fr auto 110px; min-height: 40px; }
  .source .status { text-align: right; }
  .counts { grid-row: auto; }
}
@media (hover: hover) { .line:hover { background: var(--surface); } }
</style>
