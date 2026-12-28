<script setup lang="ts">
import { computed } from 'vue'
import { ChevronDown, ChevronUp } from 'lucide-vue-next'
import { t } from '@/lib/i18n'
import { store } from '@/lib/sync'
import { ui } from '@/lib/ui-prefs'
import Sheet from '@/ui/Sheet.vue'
import { columnLabel, columns, defaultColumns } from './columns'

defineEmits<{ close: [] }>()
const shown = computed(() => (ui.columns.length ? ui.columns : defaultColumns))
const hidden = computed(() => columns.map((c) => c.id).filter((id) => !shown.value.includes(id)))
const label = (id: string) => (id === 'priority' ? t('torrents.queueOrder') : columnLabel(id))

function toggle(id: string) {
  ui.columns = shown.value.includes(id) ? shown.value.filter((x) => x !== id) : [...shown.value, id]
}
function move(id: string, step: number) {
  const next = [...shown.value], i = next.indexOf(id)
  next.splice(i, 1)
  next.splice(i + step, 0, id)
  ui.columns = next
}
function reset() {
  ui.columns = []
  ui.columnWidths = {}
}
</script>

<template>
  <Sheet :title="t('torrents.columns')" @close="$emit('close')">
    <h3>{{ t('torrents.shown') }}</h3>
    <div v-for="(id, i) in shown" :key="id" class="row">
      <label class="row grow option">
        <!-- The name is how a torrent is opened, so it always stays. -->
        <input type="checkbox" checked :disabled="id === 'name'" @change="toggle(id)" />
        <span class="grow">{{ label(id) }}<span v-if="id === 'priority' && !store.server.queueing" class="muted small"> · {{ t('torrents.queueingOff') }}</span></span>
      </label>
      <button type="button" class="icon-btn" :disabled="!i" :aria-label="t('torrents.moveLeft', { column: label(id) })" @click="move(id, -1)"><ChevronUp /></button>
      <button type="button" class="icon-btn" :disabled="i === shown.length - 1" :aria-label="t('torrents.moveRight', { column: label(id) })" @click="move(id, 1)"><ChevronDown /></button>
    </div>
    <h3 class="next">{{ t('torrents.hidden') }}</h3>
    <label v-for="id in hidden" :key="id" class="row option">
      <input type="checkbox" @change="toggle(id)" /><span class="grow">{{ label(id) }}</span>
    </label>
    <template #footer>
      <button type="button" class="btn" @click="reset">{{ t('torrents.resetColumns') }}</button>
      <button type="button" class="btn primary" @click="$emit('close')">{{ t('common.close') }}</button>
    </template>
  </Sheet>
</template>

<style scoped>
.option { min-height: var(--tap); gap: var(--s3); cursor: pointer; }
.option input { width: 18px; height: 18px; accent-color: var(--brand); }
.next { margin-top: var(--s4); }
</style>
