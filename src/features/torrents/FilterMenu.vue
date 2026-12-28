<script lang="ts">
export interface FilterItem { kind: 'status' | 'category' | 'tag' | 'tracker'; id: string; label: string }
</script>
<script setup lang="ts">
import { computed, watch } from 'vue'
import { ChevronsRight, FolderPlus, Pencil, Play, Square, Trash2, Unlink } from 'lucide-vue-next'
import { removeTorrents, startTorrents, stopTorrents } from '@/features/actions'
import { toast } from '@/lib/feedback'
import { t } from '@/lib/i18n'
import MenuItem from '@/ui/MenuItem.vue'
import Sheet from '@/ui/Sheet.vue'
import { counts, freezeFilters } from './list'
import { forceStart, removeCategories, removeTags, removeTracker } from './mutations'

const { item } = defineProps<{ item: FilterItem }>()
const emit = defineEmits<{ close: []; category: [{ name: string; edit: boolean }] }>()
const { hashes, gone } = freezeFilters()
const n = computed(() => hashes.value.length)
watch(gone, (name) => {
  if (!name) return
  toast(t('torrents.filterGone', { name }))
  emit('close')
})
const isHost = computed(() => item.kind === 'tracker' && !item.id.startsWith(':'))

function run(action: () => unknown) {
  emit('close')
  void action()
}
const bulk = (action: (hashes: string[]) => unknown) => {
  const targets = hashes.value
  run(() => action(targets))
}
const deleteCategory = () => run(() => removeCategories([item.id], t('torrents.removeCategoryText', { n: counts.value.category[item.id] ?? 0 })))
const deleteTag = () => run(() => removeTags([item.id], t('torrents.removeTagText', { n: counts.value.tag[item.id] ?? 0 })))
</script>

<template>
  <Sheet :title="item.label" @close="emit('close')">
    <template v-if="item.kind === 'category' && item.id">
      <MenuItem :icon="Pencil" :label="t('torrents.editCategory')" @click="emit('close'); emit('category', { name: item.id, edit: true })" />
      <MenuItem :icon="FolderPlus" :label="t('torrents.newSubcategory')" @click="emit('close'); emit('category', { name: `${item.id}/`, edit: false })" />
      <MenuItem :icon="Trash2" danger :label="t('torrents.removeCategory')" @click="deleteCategory" />
    </template>
    <MenuItem v-if="item.kind === 'tag' && item.id" :icon="Trash2" danger :label="t('torrents.removeTag')" @click="deleteTag" />
    <MenuItem v-if="isHost" :icon="Unlink" danger :label="t('torrents.removeTracker')" @click="run(() => removeTracker(item.id))" />

    <h3>{{ t('torrents.onShown', { n }) }}</h3>
    <MenuItem :icon="Play" :label="t('torrents.start')" :disabled="!n" @click="bulk(startTorrents)" />
    <MenuItem :icon="ChevronsRight" :label="t('torrents.forceStart')" :disabled="!n" @click="bulk(forceStart)" />
    <MenuItem :icon="Square" :label="t('torrents.stop')" :disabled="!n" @click="bulk(stopTorrents)" />
    <MenuItem :icon="Trash2" danger :label="t('torrents.removeTorrents')" :disabled="!n" @click="bulk((targets) => removeTorrents(targets))" />
  </Sheet>
</template>

<style scoped>
h3 { padding: var(--s4) 0 var(--s1); }
h3:first-child { padding-top: 0; }
</style>
