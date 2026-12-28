<script setup lang="ts">
import { computed } from 'vue'
import { Check, Copy, Download, ExternalLink, Link, SlidersHorizontal } from 'lucide-vue-next'
import { copy } from '@/lib/feedback'
import { bytes, date, number } from '@/lib/format'
import { t } from '@/lib/i18n'
import MenuItem from '@/ui/MenuItem.vue'
import Sheet from '@/ui/Sheet.vue'
import { downloadResults, downloadWithOptions, sent } from './download'
import { pluginLabel } from './plugins'
import { hostOf, httpUrl, type SearchResult } from './results'

const { result } = defineProps<{ result: SearchResult }>()
const emit = defineEmits<{ close: [] }>()

const page = computed(() => httpUrl(result.descrLink))
const count = (n: number) => (n < 0 ? t('search.unknown') : number(n))
const facts = computed(() => [
  [t('search.size'), result.fileSize < 0 ? t('search.unknown') : bytes(result.fileSize)],
  [t('search.seeds'), count(result.nbSeeders)],
  [t('search.leechers'), count(result.nbLeechers)],
  [t('search.published'), result.pubDate > 0 ? date(result.pubDate) : t('search.unknown')],
  [t('search.site'), [pluginLabel(result.engineName), hostOf(result.siteUrl)].filter(Boolean).join(' · ')],
])

function withOptions() {
  emit('close')
  downloadWithOptions([result])
}
</script>

<template>
  <Sheet :title="t('search.details')" @close="emit('close')">
    <p class="name break">{{ result.fileName }}</p>
    <dl>
      <div v-for="[label, value] in facts" :key="label"><dt class="muted">{{ label }}</dt><dd class="num break">{{ value }}</dd></div>
    </dl>
    <MenuItem :icon="SlidersHorizontal" :label="t('search.downloadOptions')" @click="withOptions" />
    <a v-if="page" class="link" :href="page" target="_blank" rel="noopener noreferrer">
      <ExternalLink aria-hidden="true" /><span class="grow">{{ t('search.openPage') }}<span class="muted small host truncate">{{ hostOf(page) }}</span></span>
    </a>
    <MenuItem :icon="Copy" :label="t('search.copyName')" @click="copy(result.fileName)" />
    <MenuItem :icon="Link" :label="t('search.copyLink')" @click="copy(result.fileUrl)" />
    <MenuItem v-if="result.descrLink" :icon="Link" :label="t('search.copyPage')" @click="copy(result.descrLink)" />
    <template #footer>
      <button type="button" class="btn primary" :disabled="sent.has(result.fileUrl)" @click="downloadResults([result]); emit('close')">
        <component :is="sent.has(result.fileUrl) ? Check : Download" aria-hidden="true" />{{ sent.has(result.fileUrl) ? t('search.downloaded') : t('search.download') }}
      </button>
    </template>
  </Sheet>
</template>

<style scoped>
.name { font-weight: 550; }
dl { padding: var(--s3) 0; margin-bottom: var(--s2); border-bottom: 1px solid var(--line); }
dl div { display: flex; justify-content: space-between; gap: var(--s4); padding: 3px 0; }
dd { text-align: right; min-width: 0; }
.link { display: flex; align-items: center; gap: var(--s3); min-height: 48px; padding: var(--s2) 0; color: inherit; text-decoration: none; }
.host { display: block; }
@media (min-width: 1024px) { .link { min-height: 40px; } }
</style>
