<script setup lang="ts">
import { MAX_KIB } from '@/lib/format'
import { ref } from 'vue'
import { post } from '@/lib/api'
import { t } from '@/lib/i18n'
import type { Torrent } from '@/lib/types'
import Field from '@/ui/Field.vue'
import UnitInput from '@/ui/UnitInput.vue'
import { act } from './index'
import { common, isFinished, joinHashes } from './selection'

const { torrents } = defineProps<{ torrents: Torrent[] }>()
const emit = defineEmits<{ done: [] }>()

// The server keeps limits as 32-bit bytes per second.
type Value = number | ''
const initial = (key: 'dl_limit' | 'up_limit'): Value => {
  const limit = common(torrents, key)
  return limit && limit > 0 ? Math.max(1, Math.round(limit / 1024)) : ''
}
const oldDown = initial('dl_limit'), oldUp = initial('up_limit')
const down = ref(oldDown), up = ref(oldUp)
const hint = (key: 'dl_limit' | 'up_limit') =>
  t(common(torrents, key) === undefined ? 'actions.keepMixedLimit' : 'actions.unlimitedHint')
const placeholder = (key: 'dl_limit' | 'up_limit') =>
  t(common(torrents, key) === undefined ? 'actions.mixed' : 'common.unlimited')

async function save() {
  const hashes = joinHashes(torrents)
  const done = await act(async () => {
    if (down.value !== oldDown) await post('torrents/setDownloadLimit', { hashes, limit: Number(down.value) * 1024 })
    if (up.value !== oldUp) await post('torrents/setUploadLimit', { hashes, limit: Number(up.value) * 1024 })
  }, t('actions.saved'))
  if (done) emit('done')
}
</script>

<template>
  <form id="action-form" class="col" @submit.prevent="save">
    <Field v-if="!torrents.every(isFinished)" :label="t('actions.downloadLimit')" :hint="hint('dl_limit')">
      <UnitInput v-model="down" unit="KiB/s" :max="MAX_KIB" :placeholder="placeholder('dl_limit')" />
    </Field>
    <Field :label="t('actions.uploadLimit')" :hint="hint('up_limit')">
      <UnitInput v-model="up" unit="KiB/s" :max="MAX_KIB" :placeholder="placeholder('up_limit')" />
    </Field>
  </form>
</template>
