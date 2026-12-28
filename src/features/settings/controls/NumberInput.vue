<script setup lang="ts">
import { ref, watch } from 'vue'

/** Number with its unit inside the field. `special` is shown as empty; text that is not a number is emitted as typed. */
const { scale = 1, special, decimal } = defineProps<{ id?: string; scale?: number; special?: number; decimal?: boolean; unit?: string; placeholder?: string; disabled?: boolean; invalid?: boolean }>()
const model = defineModel<number | string>({ required: true })

const show = (value: number | string) => {
  if (typeof value === 'string') return value
  // qBittorrent treats any negative number as "no limit" when -1 is.
  if (value === special || (special === -1 && value < 0)) return ''
  return String(Number((value / scale).toFixed(2)))
}
function parse(input: string) {
  const text = input.trim().replace(',', '.')
  if (!text) return special ?? ''
  const pattern = decimal || scale !== 1 ? /^-?\d+(\.\d+)?$/ : /^-?\d+$/
  return pattern.test(text) ? (scale === 1 ? Number(text) : Math.round(Number(text) * scale)) : input
}
const text = ref(show(model.value))
watch(model, (value) => { if (parse(text.value) !== value) text.value = show(value) })
</script>

<template>
  <span class="number" :class="{ disabled }">
    <input :id v-model="text" class="input num" type="text" :inputmode="decimal ? 'decimal' : 'numeric'" autocomplete="off" :placeholder :disabled :aria-invalid="invalid || undefined" :style="{ paddingRight: unit && text ? `${unit.length + 2.5}ch` : undefined }" @input="model = parse(text)" />
    <span v-if="unit && (text || !placeholder)" class="unit muted small" aria-hidden="true">{{ unit }}</span>
  </span>
</template>

<style scoped>
.number { position: relative; display: block; width: 100%; }
.unit { position: absolute; right: var(--s3); top: 50%; transform: translateY(-50%); pointer-events: none; }
.disabled { opacity: 0.45; }
</style>
