<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowDown, ArrowUp, CircleAlert, CircleCheck, CircleStop, Clock, Ellipsis } from 'lucide-vue-next'
import { openActions, removeTorrents, startTorrents, stopTorrents } from '@/features/actions'
import { t } from '@/lib/i18n'
import { store } from '@/lib/sync'
import { isStopped, matchesStatus, tone } from '@/lib/torrent-state'
import type { Torrent } from '@/lib/types'
import { ui } from '@/lib/ui-prefs'
import Progress from '@/ui/Progress.vue'
import { columnById, columnLabel, defaultColumns, stateColor, type Column } from './columns'
import { clearSelection, isSelected, select, selectAll, selected, sortBy, visible } from './list'
import { tableScroll } from './list'
import { useWindowing } from './windowing'

const rowHeight = computed(() => (ui.density === 'compact' ? 30 : 40))
const stateIcons = { down: ArrowDown, up: ArrowUp, done: CircleCheck, queued: Clock, stopped: CircleStop, danger: CircleAlert }

const router = useRouter()
const scroller = useTemplateRef<HTMLElement>('scroller')
const body = useTemplateRef<HTMLElement>('body')
const range = useWindowing(body, () => visible.value.map(() => rowHeight.value), scroller)
onMounted(() => {
  scroller.value!.scrollTo(tableScroll)
  document.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKey)
  Object.assign(tableScroll, { left: scroller.value!.scrollLeft, top: scroller.value!.scrollTop })
})

const shown = computed(() => (ui.columns.length ? ui.columns : defaultColumns)
  .filter((id) => id !== 'priority' || store.server.queueing)
  .flatMap((id) => columnById.get(id) ?? []))
const widthOf = (c: Column) => ui.columnWidths[c.id] ?? c.width
/** Until resized by hand, the name takes whatever room is left. */
const isElastic = (c: Column) => c.id === 'name' && !ui.columnWidths.name
const total = computed(() => shown.value.reduce((sum, c) => sum + widthOf(c), 88))
const setWidth = (c: Column, width: number) => (ui.columnWidths[c.id] = Math.min(1200, Math.max(44, Math.round(width))))

function resize(c: Column, e: PointerEvent) {
  const handle = e.currentTarget as HTMLElement, from = e.clientX, width = handle.parentElement!.offsetWidth
  handle.setPointerCapture(e.pointerId)
  const move = (m: PointerEvent) => setWidth(c, width + m.clientX - from)
  handle.addEventListener('pointermove', move)
  handle.addEventListener('lostpointercapture', () => handle.removeEventListener('pointermove', move), { once: true })
}
/** Fits the widest cell currently rendered. */
function fit(c: Column) {
  const probe = document.createRange()
  const cells = [...scroller.value!.querySelectorAll(`[data-col="${c.id}"]`)]
  setWidth(c, 26 + Math.max(...cells.map((cell) => (probe.selectNodeContents(cell), probe.getBoundingClientRect().width))))
}

// The name is a link and opens the torrent; the rest of the row selects.
function onRow(e: MouseEvent, hash: string) {
  const target = e.target as HTMLElement
  if (target.closest('button, input')) return
  const how = e.shiftKey ? 'range' : e.metaKey || e.ctrlKey ? 'toggle' : 'only'
  if (target.closest('a') && how === 'only') return
  e.preventDefault()
  e.stopPropagation()
  select(hash, how)
}
function onMenu(hash: string) {
  if (!isSelected(hash)) select(hash)
  openActions(selected.value)
}
// On document: the shortcuts work wherever the focus is, except while typing or in a dialog.
function onKey(e: KeyboardEvent) {
  const typing = (e.target as Element).closest?.('input:not([type=checkbox]), textarea, select, [contenteditable]')
  if (typing || document.querySelector('dialog[open]')) return
  if (e.key === 'Escape') clearSelection()
  else if (e.key === 'a' && (e.metaKey || e.ctrlKey)) selectAll()
  else if (e.key === 'Delete' && selected.value.length) void removeTorrents(selected.value, { deleteFiles: e.shiftKey })
  else return
  e.preventDefault()
}
async function onCheck(e: MouseEvent, hash: string) {
  select(hash, e.shiftKey ? 'range' : 'toggle')
  // The browser flipped the box on its own, which is wrong when a range keeps the row selected.
  await nextTick()
  ;(e.target as HTMLInputElement).checked = isSelected(hash)
}
let toggled = { hash: '', state: '', at: 0 }
function onDouble(e: MouseEvent, x: Torrent) {
  if ((e.target as HTMLElement).closest('button, input, a')) return
  const action = matchesStatus(x, 'completed') ? ui.dblclickCompleted : ui.dblclickDownloading
  if (action === 'details') void router.push(`/torrent/${x.hash}`)
  else if (action === 'toggle') {
    // The server reports the new state up to two seconds late; until then a repeat would send the same command again.
    if (toggled.hash === x.hash && toggled.state === x.state && Date.now() - toggled.at < 3000) return
    toggled = { hash: x.hash, state: x.state, at: Date.now() }
    void (isStopped(x.state) ? startTorrents : stopTorrents)([x.hash])
  }
}
const allChecked = computed(() => selected.value.length === visible.value.length)
</script>

<template>
  <div ref="scroller" class="scroller" tabindex="0" role="region" :aria-label="t('common.torrents')">
    <table :style="{ minWidth: `${total}px` }" :aria-rowcount="visible.length + 1">
      <colgroup>
        <col style="width: 44px" />
        <col v-for="c in shown" :key="c.id" :style="isElastic(c) ? undefined : { width: `${widthOf(c)}px` }" />
        <col v-if="!shown.some(isElastic)" />
        <col v-else style="width: 0" />
        <col style="width: 44px" />
      </colgroup>
      <thead>
        <tr aria-rowindex="1">
          <th class="check"><input type="checkbox" :checked="allChecked" :indeterminate="selected.length > 0 && !allChecked" :aria-label="t('torrents.selectAll')" @change="allChecked ? clearSelection() : selectAll()" /></th>
          <th v-for="c in shown" :key="c.id" :data-col="c.id" :class="{ figure: c.num }" :aria-sort="ui.sort === c.id ? (ui.sortDesc ? 'descending' : 'ascending') : undefined">
            <button type="button" :title="columnLabel(c.id)" @click="sortBy(c.id)">
              <span v-if="c.id === 'state_icon'" class="sr-only">{{ columnLabel(c.id) }}</span><span v-else class="truncate">{{ c.id === 'priority' ? '#' : columnLabel(c.id) }}</span>
              <component :is="ui.sortDesc ? ArrowDown : ArrowUp" v-if="ui.sort === c.id" aria-hidden="true" />
            </button>
            <span class="grip" role="separator" aria-orientation="vertical" tabindex="0" :aria-label="t('torrents.resizeColumn', { column: columnLabel(c.id) })" :aria-valuenow="widthOf(c)"
              @pointerdown.prevent="resize(c, $event)" @dblclick="fit(c)" @keydown.left.prevent="setWidth(c, widthOf(c) - 16)" @keydown.right.prevent="setWidth(c, widthOf(c) + 16)" />
          </th>
          <th aria-hidden="true" class="filler" />
          <th class="menu"><span class="sr-only">{{ t('torrents.actions') }}</span></th>
        </tr>
      </thead>
      <tbody ref="body">
        <tr v-if="range.before" aria-hidden="true" class="space" :style="{ height: `${range.before}px` }" />
        <tr v-for="(x, i) in visible.slice(range.start, range.end)" :key="x.hash" :aria-rowindex="range.start + i + 2" :aria-selected="isSelected(x.hash)"
          @click.capture="onRow($event, x.hash)" @dblclick="onDouble($event, x)" @contextmenu.prevent="onMenu(x.hash)" @mousedown="$event.shiftKey && $event.preventDefault()">
          <td class="check"><input type="checkbox" :checked="isSelected(x.hash)" :aria-label="t('torrents.selectOne', { name: x.name })" @click="onCheck($event, x.hash)" /></td>
          <td v-for="c in shown" :key="c.id" :data-col="c.id" :class="{ figure: c.num }" :title="c.text(x)">
            <RouterLink v-if="c.id === 'name'" :to="`/torrent/${x.hash}`">{{ x.name }}</RouterLink>
            <span v-else-if="c.id === 'progress'" class="row progress"><Progress class="grow" :value="x.progress" :tone="tone(x.state)" :label="columnLabel(c.id)" /><span class="num">{{ c.text(x) }}</span></span>
            <span v-else-if="c.id === 'status'" class="state" :style="{ color: stateColor(x) }">{{ c.text(x) }}</span>
            <component :is="stateIcons[tone(x.state)]" v-else-if="c.id === 'state_icon'" :aria-label="c.text(x)" role="img" :style="{ color: stateColor(x) }" />
            <template v-else>{{ c.text(x) }}</template>
          </td>
          <td class="filler" />
          <td class="menu"><button type="button" class="icon-btn" :aria-label="t('torrents.actionsFor', { name: x.name })" @click="onMenu(x.hash)"><Ellipsis /></button></td>
        </tr>
        <tr v-if="range.after" aria-hidden="true" class="space" :style="{ height: `${range.after}px` }" />
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.scroller { flex: 1; min-height: 0; overflow: auto; overflow-anchor: none; }
.scroller:focus-visible { outline-offset: -2px; }
table { width: 100%; table-layout: fixed; border-collapse: separate; border-spacing: 0; font-size: 13px; }
th, td { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 0 var(--s2); text-align: left; border-bottom: 1px solid var(--line); }
td { height: v-bind("`${rowHeight}px`"); color: var(--muted); font-variant-numeric: tabular-nums; }
.figure { text-align: right; }

th { position: sticky; top: 0; z-index: 2; height: 36px; background: var(--bg); font-weight: 550; color: var(--muted); }
th button { display: inline-flex; align-items: center; gap: 2px; max-width: 100%; height: 100%; font-weight: inherit; }
th button svg.lucide { width: 13px; height: 13px; }
th[aria-sort] { color: var(--text); }
.grip { position: absolute; top: 0; right: 0; width: 9px; height: 100%; cursor: col-resize; touch-action: none; }
.grip::after { content: ''; position: absolute; inset: 10px 0 10px auto; width: 1px; background: var(--line); }
.grip:hover::after, .grip:focus-visible::after { inset-block: 0; width: 2px; background: var(--brand); }
.grip:focus-visible { outline: none; }

.check { padding: 0 0 0 var(--s4); overflow: visible; }
.check input { display: block; width: 16px; height: 16px; accent-color: var(--brand); }
.filler { padding: 0; }
.menu { position: sticky; right: 0; padding: 0 var(--s1); background: var(--bg); }
th.menu { z-index: 3; }
.menu .icon-btn { display: grid; max-height: 28px; color: var(--muted); }

td a { color: var(--text); font-size: 14px; font-weight: 500; text-decoration: none; }
.progress .num { min-width: 42px; text-align: right; }
.state { font-weight: 550; }
td svg.lucide { width: 16px; height: 16px; vertical-align: middle; }
tr[aria-selected='true'] > td { background: var(--brand-soft); }
@media (hover: hover) {
  tbody tr:not([aria-selected='true']):hover > td { background: var(--surface); }
  td a:hover { text-decoration: underline; text-underline-offset: 3px; }
  th button:hover { color: var(--text); }
}
</style>
