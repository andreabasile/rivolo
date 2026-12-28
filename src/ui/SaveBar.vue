<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import { t } from '@/lib/i18n'

/**
 * Bar for unsaved edits on a page: show it with v-if, as the last element of the page content.
 * Save submits the surrounding form.
 */
defineProps<{ count: number; busy?: boolean; /** wrong values; selecting the message emits `errors` */ errors?: number; failure?: string }>()
defineEmits<{ discard: []; errors: [] }>()

// Toasts sit above the bar.
const el = useTemplateRef('el')
const root = document.documentElement.style
const observer = new ResizeObserver(() => root.setProperty('--toast-offset', `${el.value?.offsetHeight ?? 0}px`))
onMounted(() => observer.observe(el.value!))
onBeforeUnmount(() => {
  observer.disconnect()
  root.removeProperty('--toast-offset')
})
</script>

<template>
  <div ref="el" class="save-bar">
    <p v-if="failure" class="failure small break" role="alert">{{ failure }}</p>
    <div class="row">
      <button v-if="errors" type="button" class="status grow failure" @click="$emit('errors')">{{ t('settings.fixErrors', { n: errors }) }}</button>
      <span v-else class="status grow muted" role="status">{{ t('settings.unsaved', { n: count }) }}</span>
      <button type="button" class="btn" :disabled="busy" @click="$emit('discard')">{{ t('settings.discard') }}</button>
      <button type="submit" class="btn primary" :disabled="busy">{{ t(busy ? 'settings.saving' : 'common.save') }}</button>
    </div>
  </div>
</template>

<style scoped>
.save-bar { position: sticky; z-index: 6; bottom: calc(var(--nav-h) + env(safe-area-inset-bottom)); padding: var(--s2) var(--s4); background: var(--bg); border-top: 1px solid var(--line); }
.status { font-size: 13px; text-align: left; min-height: var(--tap); display: flex; align-items: center; }
.failure { color: var(--danger); }
p.failure { padding: var(--s1) 0 var(--s2); }
@media (min-width: 1024px) { .save-bar { bottom: 0; padding: var(--s3) 0; } }
</style>
