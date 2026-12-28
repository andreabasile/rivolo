<script setup lang="ts">
import { Ellipsis, Play, Square, Trash2 } from 'lucide-vue-next'
import { openActions, removeTorrents, startTorrents, stopTorrents } from '@/features/actions'
import { t } from '@/lib/i18n'
import { clearSelection, selected } from './list'

async function removeSelected() {
  if (await removeTorrents(selected.value)) clearSelection()
}
</script>

<template>
  <div class="bulk" role="toolbar" :aria-label="t('torrents.selected', { n: selected.length })">
    <button type="button" :disabled="!selected.length" @click="startTorrents(selected)"><Play aria-hidden="true" />{{ t('torrents.start') }}</button>
    <button type="button" :disabled="!selected.length" @click="stopTorrents(selected)"><Square aria-hidden="true" />{{ t('torrents.stop') }}</button>
    <button type="button" class="danger" :disabled="!selected.length" @click="removeSelected"><Trash2 aria-hidden="true" />{{ t('common.remove') }}</button>
    <button type="button" :disabled="!selected.length" @click="openActions(selected)"><Ellipsis aria-hidden="true" />{{ t('common.more') }}</button>
  </div>
</template>

<style scoped>
.bulk { display: flex; }
button { flex: 1; display: grid; justify-items: center; align-content: center; gap: 2px; height: var(--nav-h); font-size: 11px; font-weight: 550; transition: background var(--fast); }
button:disabled { opacity: 0.4; cursor: default; }
.danger { color: var(--danger); }
@media (min-width: 1024px) {
  button { flex: none; display: inline-flex; align-items: center; gap: 6px; height: var(--tap); padding: 0 var(--s3); font-size: 14px; border-radius: var(--radius); }
  svg.lucide { width: 16px; height: 16px; }
}
@media (hover: hover) { button:not(:disabled):hover { background: var(--surface); } }
</style>
