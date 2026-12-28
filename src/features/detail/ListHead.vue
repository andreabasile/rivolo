<script setup lang="ts" generic="K extends string">
import { ArrowDown, ArrowUp } from 'lucide-vue-next'
import { t } from '@/lib/i18n'
import { isDesktop } from '@/lib/media'

/** Sort control: clickable column heads on desktop, a select on phones. The grid comes from --cols. */
const { columns } = defineProps<{ columns: { id: K; label: string; end?: boolean; wide?: boolean; noSort?: boolean }[]; indent?: boolean }>()
const sort = defineModel<{ key: K; desc: boolean }>({ required: true })
const flip = () => (sort.value = { ...sort.value, desc: !sort.value.desc })
const pick = (key: K) => (sort.value.key === key ? flip() : (sort.value = { key, desc: key !== columns[0]!.id }))
</script>

<template>
  <div v-if="isDesktop" class="head" :class="{ indent }">
    <template v-for="column in columns" :key="column.id">
      <span v-if="column.noSort" :class="{ end: column.end, wide: column.wide }">{{ column.label }}</span>
      <button v-else type="button" :class="{ end: column.end, wide: column.wide, active: sort.key === column.id }" @click="pick(column.id)">
        <span class="truncate">{{ column.label }}</span>
        <component :is="sort.desc ? ArrowDown : ArrowUp" v-if="sort.key === column.id" :aria-label="t(sort.desc ? 'detail.descending' : 'detail.ascending')" />
      </button>
    </template>
  </div>
  <div v-else class="picker row">
    <label class="grow row small muted">
      {{ t('detail.sortBy') }}
      <select :value="sort.key" @change="sort = { ...sort, key: ($event.target as HTMLSelectElement).value as K }">
        <option v-for="column in columns.filter((c) => !c.noSort)" :key="column.id" :value="column.id">{{ column.label }}</option>
      </select>
    </label>
    <button type="button" class="icon-btn" :aria-label="t(sort.desc ? 'detail.descending' : 'detail.ascending')" @click="flip"><component :is="sort.desc ? ArrowDown : ArrowUp" /></button>
    <slot />
  </div>
</template>

<style scoped>
.head { display: grid; grid-template-columns: var(--cols); gap: var(--s3); align-items: center; border-bottom: 1px solid var(--line); font-size: 12px; font-weight: 550; color: var(--muted); }
.head.indent { padding-left: 32px; }
.head > * { display: flex; align-items: center; gap: var(--s1); min-width: 0; min-height: 34px; text-align: left; }
.head > .end { justify-content: flex-end; }
.head > .active { color: var(--text); }
.head svg.lucide { width: 13px; height: 13px; }
.picker { border-bottom: 1px solid var(--line); gap: 0; }
select { min-height: var(--tap); background: none; border: 0; color: var(--text); font-weight: 550; font-size: 16px; }
option { background: var(--bg); }
@media (max-width: 1279px) { .head > .wide { display: none; } }
</style>
