<script setup lang="ts">
import { computed } from 'vue'
import { t } from '@/lib/i18n'
import Field from '@/ui/Field.vue'
import Sheet from '@/ui/Sheet.vue'
import Toggle from '@/ui/Toggle.vue'
import { searchPrefs } from './prefs'
import { sizeUnits, sortKeys, type Filter, type SortKey } from './results'

defineProps<{ filter: Filter }>()
defineEmits<{ close: []; reset: [] }>()

const sortLabels: Record<SortKey, string> = {
  nbSeeders: 'search.seeds', nbLeechers: 'search.leechers', fileSize: 'search.size',
  fileName: 'common.name', pubDate: 'search.published', engineName: 'search.site',
}
const orders = computed(() => {
  if (searchPrefs.sort === 'fileName' || searchPrefs.sort === 'engineName') return [t('search.za'), t('search.az')]
  if (searchPrefs.sort === 'pubDate') return [t('search.newest'), t('search.oldest')]
  return [t('search.descending'), t('search.ascending')]
})
</script>

<template>
  <Sheet :title="t('search.filter')" @close="$emit('close')">
    <form id="search-filter" class="col" @submit.prevent="$emit('close')">
      <div class="pair">
        <Field :label="t('search.sortBy')">
          <select v-model="searchPrefs.sort" class="select">
            <option v-for="key in sortKeys" :key="key" :value="key">{{ t(sortLabels[key]) }}</option>
          </select>
        </Field>
        <Field :label="t('search.order')">
          <select v-model="searchPrefs.desc" class="select">
            <option :value="true">{{ orders[0] }}</option>
            <option :value="false">{{ orders[1] }}</option>
          </select>
        </Field>
      </div>
      <Field :label="t('search.filterName')" :hint="t('search.filterHint')">
        <input v-model="filter.text" class="input" type="search" autocomplete="off" />
      </Field>
      <Toggle v-model="searchPrefs.namesOnly" :label="t('search.namesOnly')" />
      <fieldset>
        <legend>{{ t('search.seeds') }}</legend>
        <div class="pair">
          <input v-model="filter.minSeeds" class="input num" type="number" min="0" inputmode="numeric" :placeholder="t('search.from')" :aria-label="`${t('search.seeds')}: ${t('search.from')}`" />
          <input v-model="filter.maxSeeds" class="input num" type="number" min="0" inputmode="numeric" :placeholder="t('search.to')" :aria-label="`${t('search.seeds')}: ${t('search.to')}`" />
        </div>
      </fieldset>
      <fieldset>
        <legend>{{ t('search.size') }}</legend>
        <div class="pair">
          <div v-for="side in (['min', 'max'] as const)" :key="side" class="row">
            <input v-model="filter[`${side}Size`]" class="input num grow" type="number" min="0" step="any" inputmode="decimal" :placeholder="t(side === 'min' ? 'search.from' : 'search.to')" :aria-label="`${t('search.size')}: ${t(side === 'min' ? 'search.from' : 'search.to')}`" />
            <select v-model="filter[`${side}Unit`]" class="select unit" :aria-label="`${t('search.unit')}: ${t(side === 'min' ? 'search.from' : 'search.to')}`">
              <option v-for="unit in sizeUnits" :key="unit">{{ unit }}</option>
            </select>
          </div>
        </div>
      </fieldset>
    </form>
    <template #footer>
      <button type="button" class="btn" @click="$emit('reset')">{{ t('search.resetFilters') }}</button>
      <button form="search-filter" class="btn primary">{{ t('search.show') }}</button>
    </template>
  </Sheet>
</template>

<style scoped>
.pair { display: grid; grid-template-columns: 1fr 1fr; gap: var(--s3); }
.pair > * { min-width: 0; }
.row { gap: var(--s1); }
.unit { width: 72px; padding-inline: var(--s2); }
fieldset { border: 0; padding: 0; min-width: 0; }
legend { padding: 0 0 6px; font-size: 13px; font-weight: 550; }
@media (max-width: 379px) { .pair { grid-template-columns: 1fr; } }
</style>
