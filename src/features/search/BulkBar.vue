<script setup lang="ts">
import { Download, Link, SlidersHorizontal } from 'lucide-vue-next'
import { copy } from '@/lib/feedback'
import { t } from '@/lib/i18n'
import { downloadResults, downloadWithOptions } from './download'
import type { SearchResult } from './results'

const { rows } = defineProps<{ rows: SearchResult[] }>()
const emit = defineEmits<{ done: [] }>()
function download() {
  void downloadResults(rows)
  emit('done')
}
</script>

<template>
  <div class="bulk" role="toolbar" :aria-label="t('search.selected', { n: rows.length })">
    <button type="button" :disabled="!rows.length" @click="download"><Download aria-hidden="true" />{{ t('search.download') }}</button>
    <button type="button" :disabled="!rows.length" @click="downloadWithOptions(rows)"><SlidersHorizontal aria-hidden="true" />{{ t('search.withOptions') }}</button>
    <button type="button" :disabled="!rows.length" @click="copy(rows.map((r) => r.fileUrl).join('\n'))"><Link aria-hidden="true" />{{ t('search.copyLinks') }}</button>
  </div>
</template>

<style scoped>
.bulk { display: flex; }
button { flex: 1; display: grid; justify-items: center; align-content: center; gap: 2px; height: var(--nav-h); font-size: 11px; font-weight: 550; transition: background var(--fast); }
button:disabled { opacity: 0.4; cursor: default; }
@media (min-width: 1024px) {
  button { flex: none; display: inline-flex; align-items: center; gap: 6px; height: var(--tap); padding: 0 var(--s3); font-size: 14px; border-radius: var(--radius); }
  svg.lucide { width: 16px; height: 16px; }
}
@media (hover: hover) { button:not(:disabled):hover { background: var(--surface); } }
</style>
