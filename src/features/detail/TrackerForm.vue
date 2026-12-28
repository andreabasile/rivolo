<script setup lang="ts">
import { ref } from 'vue'
import { t } from '@/lib/i18n'
import Field from '@/ui/Field.vue'
import Sheet from '@/ui/Sheet.vue'

/** URL and tier of one tracker. */
const { url, tier } = defineProps<{ url: string; tier: number }>()
const emit = defineEmits<{ close: []; save: [url: string, tier: number] }>()
const newUrl = ref(url)
const newTier = ref(tier)
</script>

<template>
  <Sheet :title="t('detail.editTracker')" @close="emit('close')">
    <form id="tracker" class="col" @submit.prevent="emit('save', newUrl.trim(), newTier)">
      <Field :label="t('detail.trackerUrl')"><input v-model="newUrl" class="input" required autofocus inputmode="url" autocapitalize="off" spellcheck="false"></Field>
      <Field :label="t('detail.tier')" :hint="t('detail.tierHint')"><input v-model.number="newTier" class="input num" type="number" required min="0" max="255" step="1" inputmode="numeric"></Field>
    </form>
    <template #footer>
      <button type="button" class="btn" @click="emit('close')">{{ t('common.cancel') }}</button>
      <button form="tracker" class="btn primary">{{ t('common.save') }}</button>
    </template>
  </Sheet>
</template>
