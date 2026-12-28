<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'
import { elapsed, speed } from '@/lib/format'
import { lang, t } from '@/lib/i18n'
import { axisMax, linePath, span, WINDOW, type Sample } from '@/lib/speed-history'
import { store } from '@/lib/sync'

/** Live download and upload speeds; point at the plot to read one moment. */
const { samples } = defineProps<{ samples: Sample[] }>()

const W = 1000, H = 200
const now = ref(Date.now())
const timer = setInterval(() => (now.value = Date.now()), 1000)
onUnmounted(() => clearInterval(timer))

const shown = computed(() => samples.filter((s) => s.at > now.value - WINDOW))
const time = computed(() => span(shown.value, now.value))
const peak = computed(() => ({ down: Math.max(0, ...shown.value.map((s) => s.down)), up: Math.max(0, ...shown.value.map((s) => s.up)) }))
const max = computed(() => axisMax(Math.max(peak.value.down, peak.value.up)))
const gap = computed(() => Math.max(10_000, 3 * (store.server.refresh_interval ?? 0)))
const path = (key: 'down' | 'up') => linePath(shown.value, key, now.value, time.value, max.value, W, H, gap.value)

/** Pointer position over the plot, 0..1; null when not inspecting. */
const pointer = ref<number | null>(null)
const picked = computed(() => {
  if (pointer.value === null || !shown.value.length) return null
  const at = now.value - time.value * (1 - pointer.value)
  return shown.value.reduce((best, s) => (Math.abs(s.at - at) < Math.abs(best.at - at) ? s : best))
})
function inspect(e: PointerEvent) {
  const box = (e.currentTarget as HTMLElement).getBoundingClientRect()
  pointer.value = Math.min(1, Math.max(0, (e.clientX - box.left) / box.width))
}
const tick = (value: number) => speed(value).replace(/[.,]0 /, ' ')
const clock = (at: number) => new Date(at).toLocaleTimeString(lang.value)
</script>

<template>
  <figure>
    <figcaption class="row small">
      <span class="key"><svg viewBox="0 0 20 4" aria-hidden="true"><path class="down" d="M0 2h20" /></svg>{{ t('chart.download') }}</span>
      <span class="key"><svg viewBox="0 0 20 4" aria-hidden="true"><path class="up" d="M0 2h20" /></svg>{{ t('chart.upload') }}</span>
      <span class="grow muted num readout">
        <template v-if="picked">{{ clock(picked.at) }} · ↓ {{ speed(picked.down) }} · ↑ {{ speed(picked.up) }}</template>
        <template v-else>{{ t('chart.peak') }} ↓ {{ speed(peak.down) }} · ↑ {{ speed(peak.up) }}</template>
      </span>
    </figcaption>
    <div class="plot" @pointermove="inspect" @pointerdown="inspect" @pointerleave="pointer = null">
      <svg :viewBox="`0 0 ${W} ${H}`" preserveAspectRatio="none" role="img" :aria-label="t('chart.label', { down: speed(peak.down), up: speed(peak.up) })">
        <path v-for="y in [0, H / 2, H]" :key="y" class="grid" :d="`M0 ${y}H${W}`" />
        <path class="up" :d="path('up')" />
        <path class="down" :d="path('down')" />
        <path v-if="picked" class="cursor" :d="`M${W * (1 - (now - picked.at) / time)} 0V${H}`" />
      </svg>
      <span class="tick muted num" style="top: 0">{{ tick(max) }}</span>
      <span class="tick muted num" style="top: 50%">{{ tick(max / 2) }}</span>
    </div>
    <div class="row muted axis"><span class="grow">{{ t('chart.ago', { time: elapsed(Math.round(time / 1000)) }) }}</span><span>{{ t('chart.now') }}</span></div>
  </figure>
</template>

<style scoped>
figcaption { flex-wrap: wrap; gap: var(--s1) var(--s4); margin-bottom: var(--s3); }
.key { display: inline-flex; align-items: center; gap: 6px; }
.key svg { width: 20px; height: 4px; }
.readout { text-align: right; }
.plot { position: relative; height: 180px; touch-action: pan-y; }
.plot > svg { display: block; width: 100%; height: 100%; overflow: visible; }
path { fill: none; stroke-width: 2; vector-effect: non-scaling-stroke; stroke-linejoin: round; stroke-linecap: round; }
.down { stroke: var(--down); }
.up { stroke: var(--up); stroke-dasharray: 5 4; }
.grid { stroke: var(--line); stroke-width: 1; }
.cursor { stroke: var(--muted); stroke-width: 1; }
.tick { position: absolute; left: 0; padding: 2px 6px 0 0; font-size: 11px; pointer-events: none; }
.axis { margin-top: var(--s1); font-size: 11px; }
@media (min-width: 1024px) { .plot { height: 220px; } }
</style>
