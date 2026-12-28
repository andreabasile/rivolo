<script setup lang="ts">
import { MAX_KIB } from '@/lib/format'
import { computed, onMounted, reactive, ref } from 'vue'
import { get, post } from '@/lib/api'
import { attempt } from '@/lib/feedback'
import { t } from '@/lib/i18n'
import { refresh } from '@/lib/sync'
import Field from '@/ui/Field.vue'
import Sheet from '@/ui/Sheet.vue'
import UnitInput from '@/ui/UnitInput.vue'
import { limitKeys, type Limits } from './limits'

const emit = defineEmits<{ close: [] }>()
const current = ref<Limits | null>(null)
const fields = reactive<Record<string, number | ''>>({})
const saving = ref(false)

onMounted(async () => {
  const ok = await attempt(async () => {
    current.value = await get<Limits>('transfer/getSpeedLimits')
    for (const key of limitKeys) fields[key] = current.value[key]
  })
  if (!ok) emit('close')
})

const groups = [
  { title: 'system.normalLimits', rows: [{ key: 'dl_limit', label: 'system.download' }, { key: 'up_limit', label: 'system.upload' }] },
  { title: 'system.altLimits', rows: [{ key: 'alt_dl_limit', label: 'system.download' }, { key: 'alt_up_limit', label: 'system.upload' }] },
] as const
/** Fields hold bytes/s, 0 for unlimited, NaN for text that is not a number. */
const wrong = (key: string) => !(Number(fields[key]) >= 0 && Number(fields[key]) <= MAX_KIB * 1024)
const valid = computed(() => !limitKeys.some(wrong))

async function save() {
  if (!valid.value || !current.value) return
  saving.value = true
  const ok = await attempt(() => post('transfer/setSpeedLimits', { ...fields }), t('system.limitsSaved'))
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
          <Field v-for="row in group.rows" :key="row.key" :label="t(row.label)" :error="wrong(row.key) ? t('system.limitInvalid', { max: MAX_KIB }) : undefined">
            <UnitInput v-model="fields[row.key]!" unit="KiB/s" :scale="1024" :special="0" :max="MAX_KIB" :placeholder="t('common.unlimited')" />
          </Field>
        </div>
      </fieldset>
    </form>
    <template #footer>
      <button form="limits" class="btn primary block" :disabled="!current || !valid || saving">{{ t('common.save') }}</button>
    </template>
  </Sheet>
</template>

<style scoped>
fieldset { border: 0; padding: 0; min-width: 0; }
legend { padding: 0; margin-bottom: var(--s3); font-weight: 600; }
.pair { display: grid; grid-template-columns: 1fr 1fr; gap: var(--s3); }
.pair > * { min-width: 0; }
</style>
