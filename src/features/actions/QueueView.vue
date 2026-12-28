<script setup lang="ts">
import { computed } from 'vue'
import { ArrowDown, ArrowDownToLine, ArrowUp, ArrowUpToLine } from 'lucide-vue-next'
import { post } from '@/lib/api'
import { t } from '@/lib/i18n'
import type { Torrent } from '@/lib/types'
import MenuItem from '@/ui/MenuItem.vue'
import { act } from './index'
import { joinHashes } from './selection'

/** Stays open, so a torrent can be moved several steps. */
const { torrents } = defineProps<{ torrents: Torrent[] }>()
defineEmits<{ done: [] }>()
const queued = computed(() => torrents.filter((x) => x.priority > 0))
const hashes = computed(() => joinHashes(queued.value))
const positions = computed(() => queued.value.map((x) => x.priority).sort((a, b) => a - b).join(', '))
</script>

<template>
  <p class="muted num break">{{ t('actions.position', { list: positions }) }}</p>
  <ul class="list">
    <li><MenuItem :label="t('actions.top')" :icon="ArrowUpToLine" @click="act(() => post('torrents/topPrio', { hashes }))" /></li>
    <li><MenuItem :label="t('actions.up')" :icon="ArrowUp" @click="act(() => post('torrents/increasePrio', { hashes }))" /></li>
    <li><MenuItem :label="t('actions.down')" :icon="ArrowDown" @click="act(() => post('torrents/decreasePrio', { hashes }))" /></li>
    <li><MenuItem :label="t('actions.bottom')" :icon="ArrowDownToLine" @click="act(() => post('torrents/bottomPrio', { hashes }))" /></li>
  </ul>
</template>
