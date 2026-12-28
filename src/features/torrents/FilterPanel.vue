<script setup lang="ts">
import { computed, ref } from 'vue'
import { ChevronDown, ChevronRight, Ellipsis, Plus } from 'lucide-vue-next'
import { t } from '@/lib/i18n'
import { store } from '@/lib/sync'
import { statusFilters } from '@/lib/torrent-state'
import { ui } from '@/lib/ui-prefs'
import CategorySheet from './CategorySheet.vue'
import FilterMenu, { type FilterItem } from './FilterMenu.vue'
import { categoryTree, compareText, trackerIssues } from './filters'
import { collapsed, counts, filters, hosts } from './list'
import { addTags, removeCategories, removeTags } from './mutations'

/** `phone`: the status list starts folded, or its 14 rows push everything else off screen. */
const { phone } = defineProps<{ phone?: boolean }>()
const STATUS_KEY = 'rivolo.phone-status-open'
const statusOpen = ref(!phone || localStorage.getItem(STATUS_KEY) === '1')
function onFold(kind: Kind, e: Event) {
  if (kind !== 'status') return
  statusOpen.value = (e.currentTarget as HTMLDetailsElement).open
  if (phone) localStorage.setItem(STATUS_KEY, statusOpen.value ? '1' : '0')
}

type Kind = FilterItem['kind']
interface Row extends FilterItem { count: number; depth?: number; children?: boolean; alarm?: boolean }

/** Categories, tags and hosts always stay: hiding them would make them impossible to manage. */
const useful = (always: boolean, count: number) => always || count > 0 || !ui.hideEmptyFilters

const sections = computed<{ kind: Kind; title: string; rows: Row[] }[]>(() => {
  const n = counts.value
  const row = (kind: Kind, id: string, label: string, extra: Partial<Row> = {}): Row => ({
    kind, id, label, count: (n[kind] as Record<string, number>)[id] ?? 0, ...extra,
  })
  return [
    { kind: 'status', title: t('torrents.status'), rows: statusFilters.filter((f) => useful(f === 'all' || filters.status === f, n.status[f])).map((f) => row('status', f, t(`torrents.filter_${f}`), { alarm: f === 'errored' })) },
    {
      kind: 'category', title: t('torrents.categories'), rows: [
        row('category', '', t('torrents.uncategorised')),
        ...categoryTree(Object.keys(store.categories), collapsed.value).map((c) => row('category', c.name, c.label, { depth: c.depth, children: c.hasChildren })),
      ],
    },
    { kind: 'tag', title: t('torrents.tags'), rows: [row('tag', '', t('torrents.untagged')), ...[...store.tags].sort(compareText).map((name) => row('tag', name, name))] },
    {
      kind: 'tracker', title: t('torrents.trackers'), rows: [
        ...trackerIssues.filter((issue) => useful(filters.tracker === issue, n.tracker[issue]!)).map((issue) => row('tracker', issue, t(`torrents.issue_${issue.slice(1)}`))),
        ...[...hosts.value.keys()].sort(compareText).map((host) => row('tracker', host, host)),
      ],
    },
  ]
})
const unusedCategories = computed(() => Object.keys(store.categories).filter((name) => !counts.value.category[name]))
const unusedTags = computed(() => store.tags.filter((name) => !counts.value.tag[name]))

const active = (row: Row) => filters[row.kind] === row.id
function choose(row: Row) {
  // Choosing the active one again removes it; "All" is the only way out for the status.
  if (row.kind === 'status') filters.status = row.id as typeof filters.status
  else filters[row.kind] = active(row) ? null : row.id
}
function onDouble(row: Row) {
  // The two clicks before this one switched the filter on and off again.
  if (ui.dblclickFilter === 'reset') Object.assign(filters, { status: 'all', category: null, tag: null, tracker: null, [row.kind]: row.id })
}
function onMenu(row: Row) {
  // Bulk actions apply to what is listed, so the list must show this filter first.
  if (!active(row)) choose(row)
  menu.value = row
}
function fold(name: string) {
  const next = new Set(collapsed.value)
  if (!next.delete(name)) next.add(name)
  collapsed.value = next
}
const menu = ref<FilterItem | null>(null)
const editing = ref<{ name: string; edit: boolean } | null>(null)
const add = (kind: Kind) => (kind === 'category' ? (editing.value = { name: '', edit: false }) : void addTags())
</script>

<template>
  <div>
    <details v-for="s in sections" :key="s.kind" :open="s.kind !== 'status' || statusOpen" @toggle="onFold(s.kind, $event)">
      <summary class="row">
        <ChevronRight class="fold" aria-hidden="true" /><h3 class="grow">{{ s.title }}</h3>
        <span v-if="s.kind === 'status' && !statusOpen" class="now num">{{ t(`torrents.filter_${filters.status}`) }} · {{ counts.status[filters.status] }}</span>
        <button v-if="s.kind === 'category' || s.kind === 'tag'" type="button" class="icon-btn" :aria-label="t(s.kind === 'category' ? 'torrents.newCategory' : 'torrents.newTag')"
          :title="t(s.kind === 'category' ? 'torrents.newCategory' : 'torrents.newTag')" @click.stop.prevent="add(s.kind)"><Plus /></button>
      </summary>
      <ul>
        <li v-for="r in s.rows" :key="r.id" class="row" :class="{ active: active(r) }" @contextmenu.prevent="onMenu(r)">
          <button type="button" class="pick row grow" :aria-pressed="active(r)" :style="{ paddingLeft: `${8 + (r.depth ?? 0) * 16}px` }" :title="r.id && r.kind !== 'status' ? r.label : undefined" @click="choose(r)" @dblclick="onDouble(r)">
            <span class="truncate grow">{{ r.label }}</span>
          </button>
          <button v-if="r.children" type="button" class="icon-btn mini" :aria-expanded="!collapsed.has(r.id)" :aria-label="t('torrents.subcategories', { name: r.label })" @click="fold(r.id)">
            <component :is="collapsed.has(r.id) ? ChevronRight : ChevronDown" />
          </button>
          <button v-if="active(r)" type="button" class="icon-btn mini" :aria-label="t('torrents.actionsFor', { name: r.label })" @click="onMenu(r)"><Ellipsis /></button>
          <span class="num count" :class="{ alarm: r.alarm && r.count }">{{ r.count }}</span>
        </li>
      </ul>
      <button v-if="s.kind === 'category' && unusedCategories.length" type="button" class="unused" @click="removeCategories(unusedCategories, unusedCategories.join(', '))">{{ t('torrents.removeUnused', { n: unusedCategories.length }) }}</button>
      <button v-if="s.kind === 'tag' && unusedTags.length" type="button" class="unused" @click="removeTags(unusedTags, unusedTags.join(', '))">{{ t('torrents.removeUnused', { n: unusedTags.length }) }}</button>
    </details>
    <FilterMenu v-if="menu" :item="menu" @close="menu = null" @category="editing = $event" />
    <CategorySheet v-if="editing" v-bind="editing" @close="editing = null" />
  </div>
</template>

<style scoped>
details + details { margin-top: var(--s3); }
summary { min-height: var(--tap); gap: var(--s1); padding-left: var(--s1); list-style: none; cursor: pointer; border-radius: var(--radius); }
summary::-webkit-details-marker { display: none; }
.fold { width: 14px !important; height: 14px !important; color: var(--muted); transition: transform var(--fast); }
details[open] .fold { transform: rotate(90deg); }
.now { padding-right: var(--s2); color: var(--brand); font-weight: 600; }
summary .icon-btn { color: var(--muted); }
ul { list-style: none; padding: 0; }
li { gap: 0; border-radius: var(--radius); }
.pick { min-height: var(--tap); padding-right: var(--s2); text-align: left; }
.count { min-width: 40px; padding: 0 var(--s2); text-align: right; font-size: 13px; color: var(--muted); }
.count.alarm { color: var(--danger); font-weight: 600; }
.active { background: var(--brand-soft); }
.active .pick { color: var(--brand); font-weight: 600; }
.mini { color: var(--muted); }
.unused { min-height: var(--tap); padding: 0 var(--s2); font-size: 13px; color: var(--muted); text-decoration: underline; text-underline-offset: 3px; }
@media (min-width: 1024px) {
  .pick, .unused { min-height: 30px; }
  .mini { width: 28px; height: 28px; }
  .mini svg.lucide { width: 16px; height: 16px; }
}
@media (hover: hover) { li:not(.active):hover { background: var(--surface); } }
</style>
