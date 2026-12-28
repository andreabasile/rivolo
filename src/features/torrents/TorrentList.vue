<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import { isErrored } from '@/lib/torrent-state'
import type { Torrent } from '@/lib/types'
import { ui } from '@/lib/ui-prefs'
import { isSelected, select, selecting, visible } from './list'
import TorrentRow from './TorrentRow.vue'
import { useWindowing } from './windowing'

const body = useTemplateRef<HTMLElement>('body')
const width = ref(390)
const observer = new ResizeObserver(([entry]) => (width.value = entry!.contentRect.width))
onMounted(() => observer.observe(body.value!))
onBeforeUnmount(() => observer.disconnect())

// Row heights are computed, not measured, so thousands of rows never touch the DOM. Keep in step with TorrentRow.
const pen = document.createElement('canvas').getContext('2d')!
pen.font = `550 15px ${getComputedStyle(document.body).fontFamily}`
const widths = new Map<string, number>()
function nameLines(name: string) {
  let w = widths.get(name)
  if (w === undefined) widths.set(name, (w = pen.measureText(name).width))
  return w > width.value - (32 + 36) ? 2 : 1
}
const padding = computed(() => (ui.density === 'compact' ? 7 : 12))
const layout = (x: Torrent) => {
  const lines = nameLines(x.name)
  return { lines, height: 2 * padding.value + lines * 20 + (x.progress < 1 ? 20 : 0) + 22 + (isErrored(x.state) ? 18 : 0) + 1 }
}
const layouts = computed(() => visible.value.map(layout))
const range = useWindowing(body, () => layouts.value.map((l) => l.height))
</script>

<template>
  <ul ref="body" :style="{ '--row-y': `${padding}px`, paddingTop: `${range.before}px`, paddingBottom: `${range.after}px` }">
    <TorrentRow v-for="(x, i) in visible.slice(range.start, range.end)" :key="x.hash" :torrent="x"
      :lines="layouts[range.start + i]!.lines" :style="{ height: `${layouts[range.start + i]!.height}px` }"
      :aria-setsize="visible.length" :aria-posinset="range.start + i + 1"
      :selecting :selected="selecting && isSelected(x.hash)" @toggle="select(x.hash, 'toggle')" />
  </ul>
</template>

<style scoped>
ul { list-style: none; padding: 0; overflow-anchor: none; }
</style>
