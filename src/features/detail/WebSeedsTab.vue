<script setup lang="ts">
import { ref } from 'vue'
import { ChevronRight, Copy, ListChecks, Pencil, Plus, Trash2 } from 'lucide-vue-next'
import { get, post } from '@/lib/api'
import { ask, attempt, copy } from '@/lib/feedback'
import { t } from '@/lib/i18n'
import type { Torrent } from '@/lib/types'
import MenuItem from '@/ui/MenuItem.vue'
import Sheet from '@/ui/Sheet.vue'
import LoadState from './LoadState.vue'
import SelectionBar from './SelectionBar.vue'
import { usePoll } from './poll'
import { useSelection } from './selection'

const { torrent } = defineProps<{ torrent: Torrent }>()
const seeds = ref<string[]>([])
const { loaded, failed, reload } = usePoll(async () => {
  seeds.value = (await get<{ url: string }[]>('torrents/webseeds', { hash: torrent.hash })).map((x) => x.url)
}, () => 10_000)
const { selecting, selected, count, toggle, stop } = useSelection<string>()
const targets = ref<string[]>([])

/** qBittorrent lists URLs partly decoded but only accepts strict ones, and decodes once more after splitting on "|". */
const encode = (url: string) => encodeURIComponent(url.trim().replace(/[^\w\-.~:/?#[\]@!$&'()*+,;=%]/gu, encodeURIComponent))
async function run(action: () => Promise<unknown>, success: string) {
  if (!(await attempt(action, success))) return
  targets.value = []
  stop()
  await reload()
}
async function add() {
  const answer = await ask({
    title: t('detail.addWebSeeds'), confirm: t('common.add'),
    input: { label: t('detail.addWebSeedsLabel'), multiline: true, placeholder: 'https://example.org/files/' },
  })
  const urls = answer?.value.split('\n').filter((line) => line.trim()).map(encode).join('|')
  if (urls) await run(() => post('torrents/addWebSeeds', { hash: torrent.hash, urls }), t('detail.webSeedsAdded'))
}
async function edit(url: string) {
  targets.value = []
  const answer = await ask({ title: t('detail.editWebSeed'), confirm: t('common.save'), input: { label: t('detail.webSeedUrl'), value: url, type: 'url' } })
  if (answer?.value.trim() && answer.value.trim() !== url)
    await run(() => post('torrents/editWebSeed', { hash: torrent.hash, origUrl: encode(url), newUrl: encode(answer.value) }), t('detail.webSeedSaved'))
}
async function remove(urls: string[]) {
  targets.value = []
  const answer = await ask({ title: t('detail.removeWebSeeds', { n: urls.length }), text: urls.join('\n'), confirm: t('common.remove'), danger: true })
  if (answer) await run(() => post('torrents/removeWebSeeds', { hash: torrent.hash, urls: urls.map(encode).join('|') }), t('detail.webSeedsRemoved', { n: urls.length }))
}
function copyUrls(urls: string[]) {
  void copy(urls.join('\n'))
  targets.value = []
  stop()
}
</script>

<template>
  <LoadState v-if="!loaded" :failed @retry="reload" />
  <div v-else :class="{ selecting }">
    <div class="row tools">
      <button type="button" class="btn" @click="add"><Plus aria-hidden="true" />{{ t('common.add') }}</button>
      <span class="grow" />
      <button v-if="seeds.length" type="button" class="icon-btn" :aria-label="t('detail.select')" :title="t('detail.select')" :aria-pressed="selecting" @click="selecting ? stop() : (selecting = true)"><ListChecks /></button>
    </div>
    <p v-if="!seeds.length" class="muted none">{{ t('detail.noWebSeeds') }}</p>
    <ul v-else class="list">
      <li v-for="url in seeds" :key="url" class="row">
        <input v-if="selecting" type="checkbox" :checked="selected.has(url)" :aria-label="url" @change="toggle([url])">
        <button type="button" class="line row grow" @click="selecting ? toggle([url]) : (targets = [url])">
          <span class="grow break">{{ url }}</span><ChevronRight class="muted" aria-hidden="true" />
        </button>
      </li>
    </ul>
  </div>

  <SelectionBar v-if="selecting" :count @close="stop" @all="toggle(seeds)" @actions="targets = [...selected]" />
  <Sheet v-if="targets.length" :title="targets.length === 1 ? t('detail.webSeed') : t('detail.nWebSeeds', { n: targets.length })" @close="targets = []">
    <p v-if="targets.length === 1" class="muted break">{{ targets[0] }}</p>
    <MenuItem v-if="targets.length === 1" :icon="Pencil" :label="t('common.edit')" @click="edit(targets[0]!)" />
    <MenuItem :icon="Copy" :label="t('detail.copyUrl')" @click="copyUrls(targets)" />
    <MenuItem :icon="Trash2" :label="t('common.remove')" danger @click="remove(targets)" />
  </Sheet>
</template>

<style scoped>
.selecting { padding-bottom: 64px; }
.tools { margin-bottom: var(--s2); }
.none { padding: var(--s4) 0; max-width: 60ch; }
.line { min-height: 48px; padding: var(--s2) 0; text-align: left; }
input { flex: none; width: 20px; height: 20px; accent-color: var(--brand); }
@media (min-width: 1024px) { input { width: 16px; height: 16px; } .line { min-height: 40px; } }
@media (hover: hover) { .line:hover { background: var(--surface); } }
</style>
