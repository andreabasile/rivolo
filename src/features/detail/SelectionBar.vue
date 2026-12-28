<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import { X } from 'lucide-vue-next'
import { t } from '@/lib/i18n'
/** Bar shown while selecting: count, select all, actions. */
defineProps<{ count: number }>()
const emit = defineEmits<{ all: []; actions: []; close: [] }>()
const el = useTemplateRef('el')
// Keeps toasts above the bar.
onMounted(() => document.documentElement.style.setProperty('--toast-offset', `${el.value!.offsetHeight}px`))
onBeforeUnmount(() => document.documentElement.style.removeProperty('--toast-offset'))
</script>

<template>
  <div ref="el" class="selection-bar row" role="toolbar" :aria-label="t('detail.selection')">
    <button type="button" class="icon-btn" :aria-label="t('detail.stopSelecting')" @click="emit('close')"><X /></button>
    <span class="grow num">{{ t('detail.selected', { n: count }) }}</span>
    <button type="button" class="btn ghost" @click="emit('all')">{{ t('common.all') }}</button>
    <button type="button" class="btn primary" :disabled="!count" @click="emit('actions')">{{ t('detail.actions') }}</button>
  </div>
</template>

<style scoped>
.selection-bar { position: fixed; z-index: 6; inset: auto 0 calc(var(--nav-h) + env(safe-area-inset-bottom)); padding: var(--s2) var(--s4) var(--s2) var(--s1); background: var(--bg); border-top: 1px solid var(--line); }
@media (min-width: 1024px) {
  .selection-bar { left: 76px; bottom: 0; padding: var(--s2) var(--s5) var(--s2) var(--s4); }
}
</style>
