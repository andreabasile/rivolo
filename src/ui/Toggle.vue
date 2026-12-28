<script setup lang="ts">
/** Full-width labelled switch. */
defineProps<{ label: string; hint?: string; disabled?: boolean }>()
const model = defineModel<boolean>({ required: true })
</script>

<template>
  <label class="toggle" :class="{ disabled }">
    <span class="grow">
      <span>{{ label }}</span>
      <span v-if="hint" class="muted small hint">{{ hint }}</span>
    </span>
    <input v-model="model" type="checkbox" role="switch" :disabled />
  </label>
</template>

<style scoped>
.toggle { display: flex; align-items: center; gap: var(--s4); min-height: var(--tap); padding: var(--s1) 0; cursor: pointer; }
.toggle.disabled { opacity: 0.45; cursor: default; }
.hint { display: block; }
input { appearance: none; flex: none; width: 44px; height: 26px; border-radius: 99px; background: var(--stopped); opacity: 0.55; cursor: inherit; transition: background var(--fast), opacity var(--fast); }
input::before { content: ''; display: block; width: 22px; height: 22px; margin: 2px; border-radius: 50%; background: #fff; transition: transform var(--fast); }
input:checked { background: var(--brand); opacity: 1; }
input:checked::before { transform: translateX(18px); }
</style>
