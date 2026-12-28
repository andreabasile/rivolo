<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import { ui } from '@/lib/ui-prefs'
import { groupPieces } from './piece-groups'

/** Grid of squares, each standing for one or more consecutive pieces. */
const { data, kind, rows } = defineProps<{ data: number[]; kind: 'state' | 'availability'; rows: number; label: string }>()
const canvas = useTemplateRef('canvas')
const CELL = 8
const STEP = 10

function draw() {
  const el = canvas.value
  const ctx = el?.getContext('2d')
  if (!el || !ctx || !data.length) return
  const width = el.parentElement!.clientWidth
  const columns = Math.max(1, Math.floor((width + STEP - CELL) / STEP))
  const cells = groupPieces(data, columns * rows, kind)
  const height = Math.ceil(cells.length / columns) * STEP - (STEP - CELL)
  const scale = devicePixelRatio
  el.width = width * scale
  el.height = height * scale
  el.style.height = `${height}px`
  ctx.scale(scale, scale)
  const style = getComputedStyle(el)
  const colour = (name: string) => style.getPropertyValue(name).trim()
  const empty = colour('--surface-2'), have = colour('--done'), loading = colour('--down'), available = colour('--up')
  cells.forEach((cell, i) => {
    const x = (i % columns) * STEP, y = Math.floor(i / columns) * STEP
    ctx.fillStyle = empty
    ctx.fillRect(x, y, CELL, CELL)
    ctx.globalAlpha = cell.level
    ctx.fillStyle = kind === 'state' ? have : available
    ctx.fillRect(x, y, CELL, CELL)
    ctx.globalAlpha = 1
    if (cell.active) {
      ctx.strokeStyle = loading
      ctx.lineWidth = 2
      ctx.strokeRect(x + 1, y + 1, CELL - 2, CELL - 2)
    }
  })
}
const observer = new ResizeObserver(draw)
onMounted(() => observer.observe(canvas.value!.parentElement!))
onBeforeUnmount(() => observer.disconnect())
watch([() => data, () => ui.theme], draw, { flush: 'post' })
</script>

<template><div><canvas ref="canvas" role="img" :aria-label="label" /></div></template>

<style scoped>
canvas { display: block; width: 100%; }
</style>
