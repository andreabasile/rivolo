<script setup lang="ts">
import { computed, ref } from 'vue'
import { appPrefs, saveAppPrefs } from '@/lib/app-prefs'
import { attempt } from '@/lib/feedback'
import Toggle from '@/ui/Toggle.vue'
import { reload } from './feeds'

/** Shown only while an RSS preference is off, with the switch that turns it on. */
const { pref } = defineProps<{ pref: 'rss_processing_enabled' | 'rss_auto_downloading_enabled'; label: string; hint: string }>()
const busy = ref(false)
const on = computed({
  get: () => busy.value,
  set: async () => {
    busy.value = true
    await attempt(() => saveAppPrefs({ [pref]: true }))
    busy.value = false
    void reload()
  },
})
</script>

<template>
  <div v-if="appPrefs[pref] === false" class="notice"><Toggle v-model="on" :label :hint :disabled="busy" /></div>
</template>

<style scoped>
.notice { padding: var(--s2) var(--s4); background: var(--surface); }
.notice + .notice { border-top: 1px solid var(--line); }
@media (min-width: 1024px) { .notice { padding-inline: var(--s5); } .notice > :deep(label) { max-width: 640px; } }
</style>
