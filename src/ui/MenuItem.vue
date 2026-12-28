<script setup lang="ts">
import type { Component } from 'vue'
import { Check, ChevronRight } from 'lucide-vue-next'
/** Row for action sheets and settings-style lists. */
defineProps<{ label: string; icon?: Component; hint?: string; value?: string; danger?: boolean; checked?: boolean; chevron?: boolean; disabled?: boolean }>()
</script>

<template>
  <button type="button" class="item" :class="{ danger }" :disabled :aria-pressed="checked">
    <component :is="icon" v-if="icon" aria-hidden="true" />
    <span class="grow"><span class="break">{{ label }}</span><span v-if="hint" class="muted small hint">{{ hint }}</span></span>
    <span v-if="value" class="muted truncate value">{{ value }}</span>
    <Check v-if="checked" aria-hidden="true" />
    <ChevronRight v-else-if="chevron" class="muted" aria-hidden="true" />
  </button>
</template>

<style scoped>
.item { display: flex; align-items: center; gap: var(--s3); width: 100%; min-height: 48px; padding: var(--s2) 0; text-align: left; }
.item.danger { color: var(--danger); }
.item:disabled { opacity: 0.4; cursor: default; }
.hint { display: block; }
.value { max-width: 50%; }
@media (min-width: 1024px) { .item { min-height: 40px; } }
@media (hover: hover) { .item:not(:disabled):hover { background: linear-gradient(var(--surface), var(--surface)) padding-box; box-shadow: 0 0 0 100vmax transparent; } }
</style>
