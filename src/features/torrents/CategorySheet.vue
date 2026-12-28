<script setup lang="ts">
import { isValidCategory, parentCategory } from '@/lib/labels'
import { computed, reactive, ref } from 'vue'
import { post } from '@/lib/api'
import { appPrefs } from '@/lib/app-prefs'
import { attempt } from '@/lib/feedback'
import { number } from '@/lib/format'
import { t } from '@/lib/i18n'
import { refresh, store } from '@/lib/sync'
import Field from '@/ui/Field.vue'
import PathInput from '@/ui/PathInput.vue'
import Sheet from '@/ui/Sheet.vue'
import { DEFAULT, limitActions, limitKeys, modes, resolveLimits, UNLIMITED } from './category'

const props = defineProps<{ name: string; edit: boolean }>()
const emit = defineEmits<{ close: [] }>()

const known = props.edit ? store.categories[props.name] : undefined
const form = reactive({
  name: props.name,
  savePath: known?.savePath ?? '',
  /** '' follows the global setting; null and false from the server mean "default" and "no" */
  incomplete: (known?.download_path == null ? '' : known.download_path === false ? 'false' : 'true') as '' | 'true' | 'false',
  incompletePath: typeof known?.download_path === 'string' ? known.download_path : '',
  mode: known?.share_limits_mode ?? 'Default',
  action: known?.share_limit_action ?? 'Default',
})
type LimitKey = (typeof limitKeys)[number]
const limits = reactive(Object.fromEntries(limitKeys.map((key) => {
  const value = known?.[key] ?? DEFAULT
  return [key, {
    kind: value === DEFAULT ? 'default' : value === UNLIMITED ? 'unlimited' : 'custom',
    value: value >= 0 ? value : key === 'ratio_limit' ? 1 : 1440,
  }]
})) as Record<LimitKey, { kind: 'default' | 'unlimited' | 'custom'; value: number | '' }>)

const name = computed(() => form.name.trim())
const parent = computed(() => parentCategory(name.value))
const inherited = computed(() => resolveLimits(parent.value, store.categories, appPrefs.value))
const inheritedLabel = (value: string) => t(parent.value ? 'torrents.fromParent' : 'torrents.defaultIs', { value })
const limitText = (key: LimitKey, value: number) =>
  value < 0 ? t('common.unlimited').toLowerCase() : key === 'ratio_limit' ? number(value, 2) : t('torrents.minutes', { n: value })

const tried = ref(false)
const busy = ref(false)
const nameError = computed(() => {
  if (!tried.value || props.edit) return
  if (!isValidCategory(name.value)) return t('torrents.categoryInvalid')
  if (name.value in store.categories) return t('torrents.categoryExists')
})
const badLimit = (key: LimitKey) => limits[key].kind === 'custom' && !(limits[key].value !== '' && Number(limits[key].value) >= 0)

async function save() {
  tried.value = true
  if (nameError.value || limitKeys.some(badLimit) || busy.value) return
  const limit = (key: LimitKey) => ({ default: DEFAULT, unlimited: UNLIMITED, custom: Number(limits[key].value) })[limits[key].kind]
  const params = {
    category: name.value,
    savePath: form.savePath.trim(),
    // An empty value resets an existing category to the default; leaving it out would keep the old choice.
    downloadPathEnabled: form.incomplete,
    downloadPath: form.incomplete === 'true' ? form.incompletePath.trim() : undefined,
    ratioLimit: limit('ratio_limit'),
    seedingTimeLimit: limit('seeding_time_limit'),
    inactiveSeedingTimeLimit: limit('inactive_seeding_time_limit'),
    shareLimitsMode: form.mode,
    shareLimitAction: form.action,
  }
  busy.value = true
  const ok = await attempt(() => (props.edit ? post('torrents/editCategory', params) : post('torrents/createCategory', params)), t('torrents.categorySaved', { name: name.value }))
  busy.value = false
  if (!ok) return
  emit('close')
  await refresh()
}
</script>

<template>
  <Sheet :title="t(edit ? 'torrents.editCategory' : 'torrents.newCategory')" @close="emit('close')">
    <form id="category" class="col" novalidate @submit.prevent="save">
      <Field :label="t('common.name')" :hint="edit ? undefined : t('torrents.categoryHint')" :error="nameError">
        <input v-model="form.name" class="input" :disabled="edit" :autofocus="!edit" :aria-invalid="!!nameError" autocapitalize="off" autocomplete="off" />
      </Field>
      <Field :label="t('torrents.savePath')" :hint="t('torrents.savePathHint')">
        <PathInput v-model="form.savePath" :placeholder="`${appPrefs.save_path ?? ''}/${name}`" />
      </Field>
      <Field :label="t('torrents.incompletePath')">
        <select v-model="form.incomplete" class="select">
          <option value="">{{ t('torrents.defaultIs', { value: appPrefs.temp_path_enabled ? `${appPrefs.temp_path}/${name}` : t('common.no').toLowerCase() }) }}</option>
          <option value="true">{{ t('common.yes') }}</option>
          <option value="false">{{ t('common.no') }}</option>
        </select>
      </Field>
      <Field v-if="form.incomplete === 'true'" :label="t('torrents.incompleteFolder')">
        <PathInput v-model="form.incompletePath" :placeholder="`${appPrefs.temp_path ?? ''}/${name}`" />
      </Field>

      <h3>{{ t('torrents.shareLimits') }}</h3>
      <Field v-for="key in limitKeys" :key="key" :label="t(`torrents.${key}`)" :error="tried && badLimit(key) ? t('torrents.limitInvalid') : undefined">
        <span class="row">
          <select v-model="limits[key].kind" class="select grow">
            <option value="default">{{ inheritedLabel(limitText(key, inherited[key])) }}</option>
            <option value="unlimited">{{ t('common.unlimited') }}</option>
            <option value="custom">{{ t('torrents.custom') }}</option>
          </select>
          <span v-if="limits[key].kind === 'custom'" class="figure">
            <input v-model.number="limits[key].value" class="input num" :class="{ unit: key !== 'ratio_limit' }" type="number" inputmode="decimal" min="0" :step="key === 'ratio_limit' ? 0.01 : 1" :aria-label="t(`torrents.${key}`)" :aria-invalid="badLimit(key)" /><span v-if="key !== 'ratio_limit'" class="muted small">min</span>
          </span>
        </span>
      </Field>
      <Field :label="t('torrents.limitsMode')">
        <select v-model="form.mode" class="select">
          <option value="Default">{{ inheritedLabel(t(`torrents.mode_${inherited.share_limits_mode}`)) }}</option>
          <option v-for="m in modes" :key="m" :value="m">{{ t(`torrents.mode_${m}`) }}</option>
        </select>
      </Field>
      <Field :label="t('torrents.limitAction')">
        <select v-model="form.action" class="select">
          <option value="Default">{{ inheritedLabel(t(`torrents.action_${inherited.share_limit_action}`)) }}</option>
          <option v-for="a in limitActions" :key="a" :value="a">{{ t(`torrents.action_${a}`) }}</option>
        </select>
      </Field>
    </form>
    <template #footer>
      <button form="category" class="btn primary block" :disabled="busy">{{ t(edit ? 'common.save' : 'common.add') }}</button>
    </template>
  </Sheet>
</template>

<style scoped>
.figure { position: relative; width: 116px; flex: none; }
.figure span { position: absolute; right: var(--s3); top: 50%; translate: 0 -50%; pointer-events: none; }
.unit { padding-right: 44px; appearance: textfield; }
.unit::-webkit-inner-spin-button { display: none; }
h3 { padding-top: var(--s2); }
</style>
