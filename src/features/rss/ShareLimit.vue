<script setup lang="ts">
import { computed } from 'vue'
import { t } from '@/lib/i18n'
import Field from '@/ui/Field.vue'
import UnitInput from '@/ui/UnitInput.vue'

/** -2 = global setting, -1 = no limit, anything else is the limit. */
defineProps<{ label: string; unit?: string; decimal?: boolean }>()
const model = defineModel<number>({ required: true })
// Negative numbers have a meaning of their own, so typing one is an error.
const value = computed<number | ''>({ get: () => model.value, set: (v) => { model.value = v === '' ? 0 : v < 0 ? NaN : v } })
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
    <span v-if="!(model < 0)" class="value"><UnitInput v-model="value" :unit :decimal :aria-label="`${label}, ${t('rss.value')}`" /></span>
  </div>
</template>

<style scoped>
.limit { display: flex; align-items: flex-end; gap: var(--s2); }
.value { width: 110px; }
</style>
