<script setup lang="ts">
import { computed } from 'vue'
import { Download } from 'lucide-vue-next'
import { download } from '@/lib/api'
import { attempt, copy, toast } from '@/lib/feedback'
import { t } from '@/lib/i18n'
import type { Torrent } from '@/lib/types'
import MenuItem from '@/ui/MenuItem.vue'

const { torrents } = defineProps<{ torrents: Torrent[] }>()
const emit = defineEmits<{ done: [] }>()

const rows = computed(() => {
  const all = (key: keyof Torrent, separator = '\n') => torrents.map((x) => x[key]).filter(Boolean).join(separator)
  return [
    { label: t('common.name'), text: all('name') },
    { label: t('actions.magnet'), text: all('magnet_uri') },
    { label: t('actions.hashV1'), text: all('infohash_v1') },
    { label: t('actions.hashV2'), text: all('infohash_v2') },
    { label: t('actions.id'), text: all('hash') },
    { label: t('actions.comment'), text: all('comment', '\n---------\n') },
    { label: t('actions.contentPath'), text: all('content_path') },
  ].filter((row) => row.text)
})
const exportable = computed(() => torrents.filter((x) => x.has_metadata))

async function copyRow(text: string) {
  await copy(text)
  emit('done')
}
async function exportAll() {
  let saved = 0
  for (const { hash, name } of exportable.value) {
    if (saved) await new Promise((resolve) => setTimeout(resolve, 200)) // browsers drop downloads fired in a burst
    if (await attempt(() => download('torrents/export', { hash }, `${name}.torrent`))) saved++
  }
  if (saved) toast(t('actions.exported', { n: saved }))
  emit('done')
}
</script>

<template>
  <ul class="list">
    <li v-for="row in rows" :key="row.label"><MenuItem :label="row.label" :value="torrents.length === 1 ? row.text : undefined" @click="copyRow(row.text)" /></li>
    <li v-if="exportable.length"><MenuItem :label="t('actions.export')" :icon="Download" :value="exportable.length < torrents.length ? t('actions.someOf', { some: exportable.length, total: torrents.length }) : undefined" @click="exportAll" /></li>
  </ul>
</template>
