<script setup lang="ts">
import type { Component } from 'vue'
defineProps<{ title: string; text?: string; icon?: Component }>()
</script>

<template>
  <div class="empty">
    <component :is="icon" v-if="icon" aria-hidden="true" />
    <h2>{{ title }}</h2>
    <p v-if="text" class="muted">{{ text }}</p>
    <slot />
  </div>
</template>

<style scoped>
.empty { display: flex; flex-direction: column; align-items: center; gap: var(--s2); padding: 15vh var(--s5) var(--s6); text-align: center; }
.empty > svg { width: 32px; height: 32px; color: var(--muted); margin-bottom: var(--s2); }
.empty p { max-width: 38ch; }
.empty > :deep(.btn), .empty > :slotted(.btn) { margin-top: var(--s2); }
</style>
