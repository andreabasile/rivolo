<script setup lang="ts">
import { tagsOf } from '@/lib/labels'
import { computed, nextTick, ref, watch, type Component } from 'vue'
import { ArrowDownUp, ChevronLeft, ChevronsRight, Copy, Folder, FolderInput, Gauge, ListOrdered, PencilLine, Play, SlidersHorizontal, Square, Tag, Trash2 } from 'lucide-vue-next'
import { post } from '@/lib/api'
import { speed } from '@/lib/format'
import { t } from '@/lib/i18n'
import { store } from '@/lib/sync'
import type { Torrent } from '@/lib/types'
import MenuItem from '@/ui/MenuItem.vue'
import Sheet from '@/ui/Sheet.vue'
import AdvancedView from './AdvancedView.vue'
import CopyView from './CopyView.vue'
import DetailsView from './DetailsView.vue'
import LabelView from './LabelView.vue'
import LocationView from './LocationView.vue'
import QueueView from './QueueView.vue'
import ShareView from './ShareView.vue'
import SpeedView from './SpeedView.vue'
import SslView from './SslView.vue'
import { act, actionTargets, busy, removeTorrents, startTorrents, stopTorrents } from './index'
import { common, isFinished, possible, shareMode } from './selection'

type View = 'category' | 'tags' | 'details' | 'location' | 'speed' | 'share' | 'queue' | 'copy' | 'advanced' | 'ssl'
const view = ref<View>()
const torrents = computed(() => actionTargets.value.map((hash) => store.torrents[hash]).filter((x) => x !== undefined))
const single = computed(() => (torrents.value.length === 1 ? torrents.value[0] : undefined))
const subject = computed(() => single.value?.name ?? t('actions.count', { n: torrents.value.length }))
const can = computed(() => possible(torrents.value))

const close = () => (actionTargets.value = [])
watch(actionTargets, () => (view.value = undefined))
// Removed elsewhere while the sheet was open.
watch(() => torrents.value.length, (n) => n || close())

const hashes = () => torrents.value.map((x) => x.hash)
const closeIf = async (done: Promise<boolean>) => {
  const targets = actionTargets.value
  // The sheet may have been reopened for other torrents meanwhile.
  if ((await done) && actionTargets.value === targets) close()
}
const forceStart = () => act(
  () => post('torrents/setForceStart', { hashes: hashes().join('|'), value: true }),
  t('actions.forced', { n: torrents.value.length }),
)

const values = computed(() => {
  const list = torrents.value, mixed = t('actions.mixed')
  const limit = (key: 'dl_limit' | 'up_limit', arrow: string) => {
    const value = common(list, key)
    return `${arrow} ${value === undefined ? mixed : value > 0 ? speed(value) : '∞'}`
  }
  const tags = common(list, 'tags')
  const modes = new Set(list.map(shareMode))
  const share = { default: t('actions.shareDefault'), none: t('actions.shareNone'), custom: t('actions.shareCustom') }
  return {
    category: common(list, 'category') ?? mixed,
    tags: tags === undefined && list.some((x) => tagsOf(x).length) ? mixed : tags,
    location: common(list, 'save_path') ?? mixed,
    speed: list.some((x) => x.dl_limit > 0 || x.up_limit > 0)
      ? [...(list.every(isFinished) ? [] : [limit('dl_limit', '↓')]), limit('up_limit', '↑')].join('  ')
      : t('common.unlimited'),
    share: modes.size === 1 ? share[[...modes][0]!] : mixed,
    queue: single.value ? `#${single.value.priority}` : undefined,
  }
})

interface Row { view: View; label: string; icon: Component; value?: string }
const rows = computed<Row[]>(() => [
  { view: 'category', label: t('actions.category'), icon: Folder, value: values.value.category || t('actions.noCategory') },
  { view: 'tags', label: t('actions.tags'), icon: Tag, value: values.value.tags || t('common.none') },
  { view: 'details', label: t(single.value ? 'actions.details' : 'actions.comment'), icon: PencilLine },
  { view: 'location', label: t('actions.location'), icon: FolderInput, value: values.value.location },
  { view: 'speed', label: t('actions.speed'), icon: Gauge, value: values.value.speed },
  { view: 'share', label: t('actions.share'), icon: ArrowDownUp, value: values.value.share },
  ...(store.server.queueing && torrents.value.some((x) => x.priority > 0)
    ? [{ view: 'queue' as const, label: t('actions.queue'), icon: ListOrdered, value: values.value.queue }] : []),
  { view: 'copy', label: t('actions.copy'), icon: Copy },
  { view: 'advanced', label: t('actions.advanced'), icon: SlidersHorizontal },
])

const titles = computed<Record<View, string>>(() => ({
  category: t('actions.category'), tags: t('actions.tags'), location: t('actions.location'), speed: t('actions.speed'),
  details: t(single.value ? 'actions.details' : 'actions.comment'),
  share: t('actions.share'), queue: t('actions.queue'), copy: t('actions.copy'), advanced: t('actions.advanced'), ssl: t('actions.ssl'),
}))
const views: Record<View, Component> = {
  category: LabelView, tags: LabelView, details: DetailsView, location: LocationView, speed: SpeedView,
  share: ShareView, queue: QueueView, copy: CopyView, advanced: AdvancedView, ssl: SslView,
}
const extras = computed(() => {
  if (view.value === 'category' || view.value === 'tags') return { kind: view.value }
  return view.value === 'advanced' ? { onOpen: open } : {}
})
const forms: View[] = ['details', 'location', 'speed', 'share', 'ssl']

// Forms compare with what they showed when opened, so they get a copy that sync cannot change under them.
const opened = ref<Torrent[]>([])
const content = ref<HTMLElement>()
async function open(next?: View) {
  const previous = view.value
  opened.value = torrents.value.map((x) => ({ ...x }))
  view.value = next
  await nextTick()
  // Keep keyboard focus on the way in and out; this also scrolls to the top of the new view.
  content.value?.querySelector<HTMLElement>(next ? '.up' : `[data-view="${previous}"]`)?.focus()
}
// The last queued torrent finished while its queue was shown.
watch(rows, (list) => {
  if (view.value === 'queue' && !list.some((row) => row.view === 'queue')) void open()
})
</script>

<template>
  <Sheet v-if="torrents.length" :title="view ? titles[view] : subject" @close="close">
    <div ref="content">
      <template v-if="!view">
        <div class="quick">
          <button v-if="can.start" type="button" @click="closeIf(startTorrents(hashes()))"><Play aria-hidden="true" />{{ t('actions.start') }}</button>
          <button v-if="can.stop" type="button" @click="closeIf(stopTorrents(hashes()))"><Square aria-hidden="true" />{{ t('actions.stop') }}</button>
          <button v-if="can.force" type="button" @click="closeIf(forceStart())"><ChevronsRight aria-hidden="true" />{{ t('actions.forceStart') }}</button>
          <button type="button" class="danger" @click="closeIf(removeTorrents(hashes()))"><Trash2 aria-hidden="true" />{{ t('common.remove') }}</button>
        </div>
        <ul class="list">
          <li v-for="row in rows" :key="row.view"><MenuItem :data-view="row.view" :label="row.label" :icon="row.icon" :value="row.value" chevron @click="open(row.view)" /></li>
        </ul>
      </template>
      <template v-else>
        <button type="button" class="up small" @click="open(view === 'ssl' ? 'advanced' : undefined)"><ChevronLeft aria-hidden="true" /><span class="sr-only">{{ t('common.back') }}: </span><span class="truncate">{{ view === 'ssl' ? t('actions.advanced') : subject }}</span></button>
        <component :is="views[view]" :key="view" v-bind="extras" :torrents="forms.includes(view) ? opened : torrents" @done="close" />
      </template>
    </div>
    <template v-if="view && forms.includes(view)" #footer>
      <button form="action-form" class="btn primary" :disabled="busy">{{ t('common.save') }}</button>
    </template>
  </Sheet>
</template>

<style scoped>
.quick { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: var(--s2); padding-bottom: var(--s3); }
.quick button { display: grid; justify-items: center; align-content: center; gap: 6px; min-height: 68px; padding: var(--s2) var(--s1); border-radius: var(--radius); background: var(--surface); font-size: 13px; font-weight: 550; transition: background var(--fast); }
.quick .danger { color: var(--danger); }
.up { display: flex; align-items: center; gap: var(--s1); max-width: 100%; min-height: var(--tap); margin: calc(var(--s2) * -1) 0 var(--s1) -4px; padding-right: var(--s2); color: var(--muted); }
@media (hover: hover) { .quick button:hover { background: var(--surface-2); } .up:hover { color: var(--text); } }
</style>
