<script setup lang="ts" generic="T extends string">
import { onMounted, useTemplateRef, watch } from 'vue'

/** Underlined, horizontally scrollable tab strip. */
defineProps<{ tabs: { id: T; label: string }[]; label: string }>()
const model = defineModel<T>({ required: true })
const strip = useTemplateRef('strip')
const reveal = () => strip.value?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
onMounted(reveal)
watch(model, reveal, { flush: 'post' })
function move(e: KeyboardEvent, step: number) {
  const buttons = [...(e.currentTarget as HTMLElement).querySelectorAll('button')]
  const next = buttons[(buttons.indexOf(document.activeElement as HTMLButtonElement) + step + buttons.length) % buttons.length]
  next?.focus()
  next?.click()
}
</script>

<template>
  <div ref="strip" class="tabs" role="tablist" :aria-label="label" @keydown.right.prevent="move($event, 1)" @keydown.left.prevent="move($event, -1)">
    <button v-for="tab in tabs" :key="tab.id" type="button" role="tab" :aria-selected="model === tab.id" :tabindex="model === tab.id ? 0 : -1" @click="model = tab.id">{{ tab.label }}</button>
  </div>
</template>

<style scoped>
.tabs { display: flex; gap: var(--s5); overflow-x: auto; scrollbar-width: none; border-bottom: 1px solid var(--line); padding: 0 var(--s4); }
.tabs::-webkit-scrollbar { display: none; }
button { min-height: var(--tap); white-space: nowrap; color: var(--muted); font-weight: 550; border-bottom: 2px solid transparent; }
button[aria-selected='true'] { color: var(--text); border-color: var(--text); }
button:focus-visible { outline-offset: -3px; }
</style>
