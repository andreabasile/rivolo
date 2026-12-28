<script setup lang="ts">
import { ChevronDown } from 'lucide-vue-next'

/** Native select with our own chevron; options go in the slot. */
defineOptions({ inheritAttrs: false })
const model = defineModel<string | number | boolean>({ required: true })
</script>

<template>
  <span class="picker">
    <select v-model="model" class="select" v-bind="$attrs"><slot /></select>
    <ChevronDown aria-hidden="true" />
  </span>
</template>

<style scoped>
.picker { position: relative; display: block; width: 100%; }
.select { appearance: none; padding-right: 36px; text-overflow: ellipsis; }
.select:disabled { opacity: 0.45; }
svg { position: absolute; right: 10px; top: 50%; width: 18px; height: 18px; transform: translateY(-50%); color: var(--muted); pointer-events: none; }
</style>
