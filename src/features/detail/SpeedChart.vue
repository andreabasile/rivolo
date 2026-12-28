<script setup lang="ts">
import { computed } from 'vue'
import { duration, speed } from '@/lib/format'
import { t } from '@/lib/i18n'
import { niceMax, linePath, type Sample } from './speed-history'

const { samples } = defineProps<{ samples: Sample[] }>()
const now = computed(() => samples.at(-1)?.at ?? 0)
/** At least a minute wide, then grows with the history. */
const span = computed(() => Math.max(60_000, now.value - (samples[0]?.at ?? 0)))
const max = computed(() => niceMax(Math.max(...samples.map((s) => Math.max(s.down, s.up)), 0)))
const lines = computed(() => (['down', 'up'] as const).map((key) => ({
  key, label: t(key === 'down' ? 'detail.download' : 'detail.upload'), value: speed(samples.at(-1)?.[key] ?? 0),
  path: linePath(samples, key, now.value, span.value, max.value),
})))
</script>

<template>
  <figure>
    <figcaption>
      <div v-for="line in lines" :key="line.key" :class="line.key">
        <span class="small muted row"><svg class="key" viewBox="0 0 18 4" aria-hidden="true"><path d="M1 2H17" /></svg>{{ line.label }}</span>
        <strong class="num">{{ line.value }}</strong>
      </div>
    </figcaption>
    <div class="plot">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" :aria-label="lines.map((l) => `${l.label} ${l.value}`).join(', ')">
        <path v-for="y in [0, 50, 100]" :key="y" class="grid" :d="`M0 ${y}H100`" />
        <path v-for="line in lines" :key="line.key" class="line" :class="line.key" :d="line.path" />
      </svg>
      <span class="tick num" style="top: 0">{{ speed(max) }}</span>
      <span class="tick num" style="top: 50%">{{ speed(max / 2) }}</span>
    </div>
    <div class="axis num"><span>{{ t('detail.ago', { time: duration(Math.round(span / 1000)) }) }}</span><span>{{ t('detail.now') }}</span></div>
  </figure>
</template>

<style scoped>
figcaption { display: grid; grid-template-columns: 1fr 1fr; gap: var(--s4); margin-bottom: var(--s3); }
strong { font-size: 22px; font-weight: 600; letter-spacing: -0.02em; }
.key { width: 18px; height: 4px; }
.plot { position: relative; height: 132px; }
.plot svg { display: block; width: 100%; height: 100%; overflow: visible; }
path { fill: none; vector-effect: non-scaling-stroke; }
.grid { stroke: var(--line); stroke-width: 1; }
.line, .key path { stroke-width: 2; stroke-linejoin: round; stroke-linecap: round; }
.down path, .line.down { stroke: var(--down); }
.up path, .line.up { stroke: var(--up); stroke-dasharray: 5 4; }
.tick { position: absolute; left: 0; padding: 1px 4px 0 0; font-size: 11px; color: var(--muted); background: color-mix(in srgb, var(--bg) 75%, transparent); }
.axis { display: flex; justify-content: space-between; padding-top: var(--s1); font-size: 11px; color: var(--muted); }
@media (min-width: 1024px) { .plot { height: 180px; } }
</style>
