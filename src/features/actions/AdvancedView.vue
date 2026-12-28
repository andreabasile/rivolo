<script setup lang="ts">
import { computed, ref } from 'vue'
import { FileCheck, KeyRound, Megaphone } from 'lucide-vue-next'
import { post } from '@/lib/api'
import { appPrefs } from '@/lib/app-prefs'
import { ask } from '@/lib/feedback'
import { t } from '@/lib/i18n'
import type { Torrent } from '@/lib/types'
import MenuItem from '@/ui/MenuItem.vue'
import Toggle from '@/ui/Toggle.vue'
import { act } from './index'
import { isFinished, joinHashes, possible } from './selection'

const { torrents } = defineProps<{ torrents: Torrent[] }>()
const emit = defineEmits<{ done: []; open: [view: 'ssl'] }>()

type Flag = 'seq_dl' | 'f_l_piece_prio' | 'super_seeding'
const unfinished = computed(() => torrents.filter((x) => !isFinished(x)))
const finished = computed(() => torrents.filter(isFinished))
const checkable = computed(() => torrents.filter((x) => x.has_metadata))

const flags = computed(() => [
  { key: 'seq_dl' as Flag, of: unfinished.value, label: t('actions.sequential'), hint: t('actions.sequentialHint') },
  { key: 'f_l_piece_prio' as Flag, of: unfinished.value, label: t('actions.firstLast'), hint: t('actions.firstLastHint') },
  { key: 'super_seeding' as Flag, of: finished.value, label: t('actions.superSeeding'), hint: t('actions.superSeedingHint') },
].filter((flag) => flag.of.length).map((flag) => {
  const some = flag.of.filter((x) => x[flag.key]).length, total = flag.of.length
  return { ...flag, on: some === total, hint: some && some < total ? t('actions.onFor', { some, total }) : flag.hint }
}))

const failures = ref(0) // re-creates the switches, which have already flipped, when a change fails
async function set(key: Flag, of: Torrent[], value: boolean) {
  // Two of these endpoints only toggle, so send just the torrents that must change.
  const changing = of.filter((x) => x[key] !== value)
  const hashes = joinHashes(changing)
  if (!hashes) return
  const done = await act(() => {
    if (key === 'seq_dl') return post('torrents/toggleSequentialDownload', { hashes })
    if (key === 'f_l_piece_prio') return post('torrents/toggleFirstLastPiecePrio', { hashes })
    return post('torrents/setSuperSeeding', { hashes, value })
  })
  if (!done) return void failures.value++
  // The server reports the new value a second or two later; a second tap must not wait for it.
  for (const torrent of changing) torrent[key] = value
}

async function recheck() {
  const confirmed = appPrefs.value.confirm_torrent_recheck === false || (await ask({
    title: t('actions.recheckTitle', { n: checkable.value.length }), text: t('actions.recheckText'), confirm: t('actions.recheck'),
  }))
  if (!confirmed) return
  if (await act(() => post('torrents/recheck', { hashes: joinHashes(checkable.value) }), t('actions.rechecking'))) emit('done')
}
async function reannounce() {
  if (await act(() => post('torrents/reannounce', { hashes: joinHashes(torrents) }), t('actions.reannounced'))) emit('done')
}
</script>

<template>
  <ul class="list">
    <li v-for="flag in flags" :key="`${flag.key}${failures}`"><Toggle :model-value="flag.on" :label="flag.label" :hint="flag.hint" @update:model-value="set(flag.key, flag.of, $event)" /></li>
    <li v-if="checkable.length"><MenuItem :label="t('actions.recheck')" :hint="t('actions.recheckHint')" :icon="FileCheck" @click="recheck" /></li>
    <li v-if="possible(torrents).reannounce"><MenuItem :label="t('actions.reannounce')" :hint="t('actions.reannounceHint')" :icon="Megaphone" @click="reannounce" /></li>
    <li v-if="torrents.length === 1"><MenuItem :label="t('actions.ssl')" :icon="KeyRound" chevron @click="emit('open', 'ssl')" /></li>
  </ul>
</template>
