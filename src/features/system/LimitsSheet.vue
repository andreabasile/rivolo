<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { get, post } from '@/lib/api'
import { attempt } from '@/lib/feedback'
import { t } from '@/lib/i18n'
import { refresh } from '@/lib/sync'
import Field from '@/ui/Field.vue'
import Sheet from '@/ui/Sheet.vue'
import { fromField, limitKeys, MAX_KIB, toField, type Limits } from './limits'

const emit = defineEmits<{ close: [] }>()
const current = ref<Limits | null>(null)
const fields = reactive<Record<string, string>>({})
const saving = ref(false)

onMounted(async () => {
  const ok = await attempt(async () => {
    current.value = await get<Limits>('transfer/getSpeedLimits')
    for (const key of limitKeys) fields[key] = toField(current.value[key])
  })
  if (!ok) emit('close')
})

const groups = [
  { title: 'system.normalLimits', rows: [{ key: 'dl_limit', label: 'system.download' }, { key: 'up_limit', label: 'system.upload' }] },
  { title: 'system.altLimits', rows: [{ key: 'alt_dl_limit', label: 'system.download' }, { key: 'alt_up_limit', label: 'system.upload' }] },
] as const
const valid = computed(() => limitKeys.every((key) => fromField(fields[key] ?? '') !== null))

async function save() {
  if (!valid.value || !current.value) return
  // Untouched fields go back exactly as they came: the KiB shown may be rounded.
  const limits = Object.fromEntries(limitKeys.map((key) =>
    [key, fields[key] === toField(current.value![key]) ? current.value![key] : fromField(fields[key]!)]))
  saving.value = true
  const ok = await attempt(() => post('transfer/setSpeedLimits', limits), t('system.limitsSaved'))
  saving.value = false
  if (!ok) return
  void refresh()
  emit('close')
}
</script>

<template>
  <Sheet :title="t('system.speedLimits')" @close="emit('close')">
    <p v-if="!current" class="muted">{{ t('common.loading') }}</p>
    <form v-else id="limits" class="col" @submit.prevent="save">
      <p class="muted small">{{ t('system.limitsHint') }}</p>
      <fieldset v-for="group in groups" :key="group.title">
        <legend>{{ t(group.title) }}</legend>
        <div class="pair">
          <Field v-for="row in group.rows" :key="row.key" :label="`${t(row.label)}, KiB/s`" :error="fromField(fields[row.key]!) === null ? t('system.limitInvalid', { max: MAX_KIB }) : undefined">
            <input v-model="fields[row.key]" class="input num" inputmode="numeric" autocomplete="off" :placeholder="t('common.unlimited')" :aria-invalid="fromField(fields[row.key]!) === null" />
          </Field>
        </div>
      </fieldset>
    </form>
    <template #footer>
      <button type="button" class="btn" @click="emit('close')">{{ t('common.cancel') }}</button>
      <button form="limits" class="btn primary" :disabled="!current || !valid || saving">{{ t('common.save') }}</button>
    </template>
  </Sheet>
</template>

<style scoped>
fieldset { border: 0; padding: 0; min-width: 0; }
legend { padding: 0; margin-bottom: var(--s3); font-weight: 600; }
.pair { display: grid; grid-template-columns: 1fr 1fr; gap: var(--s3); }
.pair > * { min-width: 0; }
</style>
