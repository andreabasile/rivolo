<script setup lang="ts">
import { computed, ref } from 'vue'
import { appPrefs, saveAppPrefs } from '@/lib/app-prefs'
import { attempt } from '@/lib/feedback'
import Toggle from '@/ui/Toggle.vue'
import { reload } from './feeds'

type Pref = 'rss_processing_enabled' | 'rss_auto_downloading_enabled'
/** Shown only while an RSS preference is off, with the switch that turns it on together with the one it needs. */
const { pref, also } = defineProps<{ pref: Pref; label: string; hint: string; also?: Pref; alsoHint?: string }>()
const alsoOff = computed(() => !!also && appPrefs.value[also] === false)
const busy = ref(false)
const on = computed({
  get: () => busy.value,
  set: async () => {
    busy.value = true
    await attempt(() => saveAppPrefs({ [pref]: true, ...(alsoOff.value ? { [also!]: true } : {}) }))
    busy.value = false
    void reload()
  },
})
</script>

<template>
  <div v-if="appPrefs[pref] === false || alsoOff" class="notice"><Toggle v-model="on" :label :hint="alsoOff ? alsoHint : hint" :disabled="busy" /></div>
</template>

<style scoped>
.notice { padding: var(--s2) var(--s4); background: var(--surface); }
@media (min-width: 1024px) { .notice { padding-inline: var(--s5); } .notice > :deep(label) { max-width: 640px; } }
</style>
