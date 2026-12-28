<script setup lang="ts">
import { t } from '@/lib/i18n'
import Field from '@/ui/Field.vue'

/** -2 = global setting, -1 = no limit, anything else is the limit. */
defineProps<{ label: string; step?: number }>()
const model = defineModel<number>({ required: true })
const setValue = (e: Event) => (model.value = Math.max(0, Number((e.target as HTMLInputElement).value) || 0))
</script>

<template>
  <div class="limit">
    <Field class="grow" :label>
      <select class="select" :value="Math.min(model, 0) || 0" @change="model = Number(($event.target as HTMLSelectElement).value)">
        <option :value="-2">{{ t('rss.global') }}</option>
        <option :value="-1">{{ t('rss.noLimit') }}</option>
        <option :value="0">{{ t('rss.custom') }}</option>
      </select>
    </Field>
    <input v-if="model >= 0" class="input num" type="number" min="0" :step="step ?? 1" inputmode="decimal" :aria-label="`${label}, ${t('rss.value')}`" :value="model" @change="setValue" />
  </div>
</template>

<style scoped>
.limit { display: flex; align-items: flex-end; gap: var(--s2); }
.limit > input { width: 110px; }
</style>
