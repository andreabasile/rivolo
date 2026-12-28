<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref, useTemplateRef, watch } from 'vue'
import { useRouter } from 'vue-router'
import { appPrefs } from '@/lib/app-prefs'
import { t } from '@/lib/i18n'
import AddSheet from './AddSheet.vue'
import { addRequest, openAdd, startedFromLink } from './index'
import { isSource, splitSources } from './sources'

const dragging = ref(false)
const overlay = useTemplateRef('overlay')
// A popover sits in the top layer, so the hint also shows above an open sheet.
watch(dragging, async (on) => {
  await nextTick()
  if (on) overlay.value?.showPopover()
  else overlay.value?.hidePopover()
})

const isEditable = (target: EventTarget | null) =>
  target instanceof Element && !!target.closest('input, textarea, select, [contenteditable]')
const linksIn = (data: DataTransfer | null) => splitSources(data?.getData('text') ?? '').filter(isSource).join('\n')
const hasFiles = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files')

function onDragOver(e: DragEvent) {
  if (!hasFiles(e) && (isEditable(e.target) || !e.dataTransfer?.types.includes('text/plain'))) return
  e.preventDefault()
  dragging.value = hasFiles(e)
}
function onDragLeave(e: DragEvent) {
  if (!e.relatedTarget) dragging.value = false
}
function onDrop(e: DragEvent) {
  dragging.value = false
  if (e.defaultPrevented) return
  if (hasFiles(e)) {
    e.preventDefault()
    const files = [...e.dataTransfer!.items]
      .filter((item) => item.kind === 'file' && !item.webkitGetAsEntry()?.isDirectory)
      .flatMap((item) => item.getAsFile() ?? [])
    if (files.length) openAdd({ files })
  } else if (!isEditable(e.target)) {
    const urls = linksIn(e.dataTransfer)
    if (!urls) return
    e.preventDefault()
    openAdd({ urls })
  }
}
function onPaste(e: ClipboardEvent) {
  if (isEditable(e.target)) return
  const files = [...(e.clipboardData?.files ?? [])].filter((file) => /\.torrent$/i.test(file.name))
  const urls = linksIn(e.clipboardData)
  if (files.length || urls) openAdd({ urls, files })
}

const listeners = { dragover: onDragOver, dragleave: onDragLeave, drop: onDrop, paste: onPaste } as unknown as Record<string, EventListener>
onMounted(() => Object.entries(listeners).forEach(([type, run]) => window.addEventListener(type, run)))
const router = useRouter()
onMounted(async () => {
  if (!startedFromLink) return
  await router.isReady()
  // One more history entry, so that back closes the sheet instead of leaving the app.
  if (addRequest.value) await router.push({ path: '/', force: true })
})
onUnmounted(() => Object.entries(listeners).forEach(([type, run]) => window.removeEventListener(type, run)))
</script>

<template>
  <!-- After a login the preferences arrive a moment later; the form takes its defaults from them. -->
  <AddSheet v-if="addRequest && 'save_path' in appPrefs" />
  <div ref="overlay" class="drop" popover="manual"><p>{{ t('add.drop') }}</p></div>
</template>

<style scoped>
.drop { width: 100%; height: 100%; max-width: none; max-height: none; border: 0; padding: var(--s4); background: color-mix(in srgb, var(--bg) 88%, transparent); color: var(--text); pointer-events: none; }
.drop p { display: grid; place-items: center; height: 100%; border: 2px dashed var(--brand); border-radius: var(--radius-lg); font-size: 22px; font-weight: 650; }
</style>
