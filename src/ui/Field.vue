<script setup lang="ts">
/** Label + control + hint/error. The control goes in the default slot. */
defineProps<{ label: string; hint?: string; error?: string }>()
</script>

<template>
  <label class="field">
    <span class="label">{{ label }}</span>
    <slot />
    <span v-if="error" class="error small" role="alert">{{ error }}</span>
    <span v-else-if="hint" class="muted small">{{ hint }}</span>
  </label>
</template>

<style scoped>
.field { display: flex; flex-direction: column; gap: 6px; }
.label { font-size: 13px; font-weight: 550; }
.error { color: var(--danger); }
</style>
