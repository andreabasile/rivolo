<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import { X } from 'lucide-vue-next'
import { t } from '@/lib/i18n'
import { openSheets } from './sheets'

/** Bottom sheet on phones, centred dialog on desktop. Mount with v-if; it opens itself. */
defineProps<{ title: string; wide?: boolean }>()
const emit = defineEmits<{ close: [] }>()
const el = useTemplateRef('el')
const requestClose = () => emit('close')
onMounted(() => {
  el.value!.showModal()
  openSheets.push(requestClose)
})
onBeforeUnmount(() => {
  openSheets.splice(openSheets.indexOf(requestClose), 1)
  // close() gives focus back to the opener; removing the element would drop it.
  el.value!.close()
  void nextTick(() => {
    if (document.activeElement !== document.body) return
    // The opener is gone: fall back to the title of what is on top now.
    const title = ([...document.querySelectorAll('dialog[open]')].at(-1) ?? document).querySelector<HTMLElement>('h1, h2')
    title?.setAttribute('tabindex', '-1')
    title?.focus({ preventScroll: true })
  })
})
</script>

<template>
  <Teleport to="body">
    <dialog ref="el" class="sheet" :class="{ wide }" :aria-label="title" @cancel.self.prevent="emit('close')" @mousedown.self="emit('close')">
      <div class="panel">
        <header class="row">
          <h2 class="grow truncate">{{ title }}</h2>
          <button type="button" class="icon-btn" :aria-label="t('common.close')" @click="emit('close')"><X /></button>
        </header>
        <div class="body"><slot /></div>
        <footer v-if="$slots.footer" class="row"><slot name="footer" /></footer>
      </div>
    </dialog>
  </Teleport>
</template>

<style scoped>
.sheet { border: 0; padding: 0; background: none; color: inherit; width: 100%; max-width: 100%; max-height: none; margin: auto 0 0; overscroll-behavior: contain; }
.sheet::backdrop { background: rgb(0 0 0 / 0.45); }
.panel { display: flex; flex-direction: column; max-height: 90dvh; background: var(--bg); border-radius: var(--radius-lg) var(--radius-lg) 0 0; animation: up 220ms cubic-bezier(0.2, 0.8, 0.2, 1); }
header { padding: var(--s3) var(--s2) var(--s2) var(--s4); }
.body { overflow-y: auto; padding: var(--s2) var(--s4) var(--s4); overscroll-behavior: contain; }
footer { padding: var(--s3) var(--s4) calc(var(--s3) + env(safe-area-inset-bottom)); border-top: 1px solid var(--line); }
footer :slotted(.btn) { flex: 1; }
.panel:not(:has(footer)) .body { padding-bottom: calc(var(--s4) + env(safe-area-inset-bottom)); }
@keyframes up { from { transform: translateY(24px); opacity: 0; } }
@media (min-width: 640px) {
  .sheet { width: 480px; margin: auto; }
  .sheet.wide { width: min(860px, calc(100vw - 48px)); }
  .panel { border-radius: var(--radius-lg); border: 1px solid var(--line); max-height: 84dvh; }
  footer { justify-content: flex-end; }
  footer :slotted(.btn) { flex: none; }
}
</style>
