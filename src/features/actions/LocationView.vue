<script setup lang="ts">
import { computed, ref } from 'vue'
import { post } from '@/lib/api'
import { ask } from '@/lib/feedback'
import { t } from '@/lib/i18n'
import type { Torrent } from '@/lib/types'
import Field from '@/ui/Field.vue'
import PathInput from '@/ui/PathInput.vue'
import Toggle from '@/ui/Toggle.vue'
import { act } from './index'
import { common, isFinished, joinHashes } from './selection'

const { torrents } = defineProps<{ torrents: Torrent[] }>()
const emit = defineEmits<{ done: [] }>()

const managed = torrents.filter((x) => x.auto_tmm).length
const auto = ref(managed === torrents.length)
const autoHint = computed(() => managed && managed < torrents.length
  ? t('actions.onFor', { some: managed, total: torrents.length }) : t('actions.autoHint'))
const oldSave = common(torrents, 'save_path')
// Clearing the incomplete folder of an unfinished torrent makes qBittorrent store the save path there instead.
const straight = torrents.every((x) => !x.download_path || x.download_path === x.save_path)
const follows = straight && torrents.some((x) => x.download_path)
const oldDownload = straight ? '' : common(torrents, 'download_path')
const savePath = ref(oldSave ?? '')
const downloadPath = ref(oldDownload ?? '')
const missing = ref(false)

async function save() {
  const hashes = joinHashes(torrents)
  const path = savePath.value.trim(), incomplete = downloadPath.value.trim()
  missing.value = !auto.value && !path && oldSave !== undefined
  if (missing.value) return
  if (auto.value) {
    if (managed === torrents.length) return emit('done')
    if (!(await ask({ title: t('actions.autoTitle'), text: t('actions.autoText'), confirm: t('actions.turnOn') }))) return
  }
  const done = await act(async () => {
    if (auto.value) return post('torrents/setAutoManagement', { hashes, enable: true })
    const moved = path !== (oldSave ?? '')
    // setLocation also turns automatic management off; setSavePath checks that the folder is writable but skips managed torrents.
    if (moved && managed) await post('torrents/setLocation', { hashes, location: path })
    else if (moved) await post('torrents/setSavePath', { id: hashes, path })
    else if (managed) await post('torrents/setAutoManagement', { hashes, enable: false })
    if (incomplete !== (oldDownload ?? '') || (moved && follows)) await post('torrents/setDownloadPath', { id: hashes, path: incomplete })
  }, t('actions.saved'))
  if (done) emit('done')
}
</script>

<template>
  <form id="action-form" class="col" @submit.prevent="save">
    <Toggle v-model="auto" :label="t('actions.auto')" :hint="autoHint" />
    <template v-if="!auto">
      <Field :label="t('actions.savePath')" :error="missing ? t('actions.savePathEmpty') : undefined" :hint="t(oldSave === undefined ? 'actions.keepMixed' : 'actions.savePathHint')">
        <PathInput v-model="savePath" :required="oldSave !== undefined" :placeholder="oldSave === undefined ? t('actions.mixed') : undefined" />
      </Field>
      <Field v-if="!torrents.every(isFinished)" :label="t('actions.downloadPath')" :hint="t(oldDownload === undefined ? 'actions.keepMixed' : 'actions.downloadPathHint')">
        <PathInput v-model="downloadPath" :placeholder="oldDownload === undefined ? t('actions.mixed') : undefined" />
      </Field>
    </template>
    <p v-else-if="oldSave" class="muted small break">{{ oldSave }}</p>
  </form>
</template>
