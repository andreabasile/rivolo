<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watchEffect, watch } from 'vue'
import { t } from '@/lib/i18n'

/**
 * Number with its unit inside the field. The model is NaN while the text is not a number, and '' or `special` when empty.
 * Wrong values also block the submit of a surrounding form.
 */
defineOptions({ inheritAttrs: false })
const { scale = 1, special, min = 0, max, decimal, invalid } = defineProps<{
  unit?: string
  /** model = shown number * scale */
  scale?: number
  /** model value shown as an empty field, such as -1 for "no limit" */
  special?: number
  /** limits of the shown number */
  min?: number; max?: number
  decimal?: boolean; placeholder?: string; disabled?: boolean; invalid?: boolean
}>()
const model = defineModel<number | ''>({ required: true })

const show = (value: number | '') => {
  // qBittorrent treats any negative number as "no limit" when -1 is.
  if (value === '' || Number.isNaN(value) || value === special || (special === -1 && value < 0)) return ''
  return String(Number((value / scale).toFixed(2)))
}
function parse(input: string): number | '' {
  const text = input.trim().replace(',', '.')
  if (!text) return special ?? ''
  if (!(decimal ? /^-?\d+(\.\d*)?$/ : /^-?\d+$/).test(text)) return NaN
  return scale === 1 ? Number(text) : Math.round(Number(text) * scale)
}

const text = ref(show(model.value))
let typing = false
function onInput() {
  // A parent may store something else for unfinished text; that must not rewrite the field under the cursor.
  typing = true
  model.value = parse(text.value)
  void nextTick(() => (typing = false))
}
watch(model, (value) => { if (!typing) text.value = show(value) })

const problem = computed(() => {
  const value = parse(text.value)
  if (value === '' || value === special) return ''
  if (Number.isNaN(value)) return t(decimal ? 'settings.errDecimal' : 'settings.errNumber')
  const shown = value / scale
  if (shown >= min && (max === undefined || shown <= max)) return ''
  return max === undefined ? t('settings.errMin', { min }) : t('settings.errRange', { min, max })
})
const input = useTemplateRef('input')
watchEffect(() => input.value?.setCustomValidity(problem.value))
</script>

<template>
  <span class="unit-input" :class="{ disabled }">
    <input ref="input" v-bind="$attrs" v-model="text" class="input num" type="text" :inputmode="decimal ? 'decimal' : 'numeric'" autocomplete="off" :placeholder :disabled :aria-invalid="invalid || !!problem || undefined" :style="unit ? { paddingRight: `calc(${unit.length * 0.7}ch + 18px)` } : undefined" @input="onInput" />
    <span v-if="unit" class="unit muted small">{{ unit }}</span>
  </span>
</template>

<style scoped>
.unit-input { position: relative; display: block; width: 100%; }
.unit { position: absolute; right: var(--s3); top: 50%; transform: translateY(-50%); pointer-events: none; }
.disabled { opacity: 0.45; }
</style>
