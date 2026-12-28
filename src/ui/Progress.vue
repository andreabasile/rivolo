<script setup lang="ts">
import type { Tone } from '@/lib/torrent-state'
const { value, tone = 'down', label } = defineProps<{ value: number; tone?: Tone; label?: string }>()
</script>

<template>
  <div class="track" role="progressbar" :aria-valuenow="Math.floor(value * 100)" aria-valuemin="0" aria-valuemax="100" :aria-label="label">
    <div class="fill" :style="{ transform: `scaleX(${Math.min(1, Math.max(0, value))})`, background: `var(--${tone})` }" />
  </div>
</template>

<style scoped>
.track { height: 3px; border-radius: 3px; background: var(--surface-2); overflow: hidden; }
.fill { height: 100%; transform-origin: left; transition: transform 400ms ease-out; }
</style>
