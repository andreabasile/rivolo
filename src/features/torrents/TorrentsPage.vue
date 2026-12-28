<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { ArrowDownUp, CheckCheck, Columns3, Ellipsis, ListChecks, ListFilter, Pause, Play, Plus, SlidersHorizontal, Square, SquareDashed, X } from 'lucide-vue-next'
import { openAdd } from '@/features/add'
import { t } from '@/lib/i18n'
import { store } from '@/lib/sync'
import { statusFilters } from '@/lib/torrent-state'
import { ui } from '@/lib/ui-prefs'
import Empty from '@/ui/Empty.vue'
import MenuItem from '@/ui/MenuItem.vue'
import Page from '@/ui/Page.vue'
import Sheet from '@/ui/Sheet.vue'
import BulkActions from './BulkActions.vue'
import { columnLabel } from './columns'
import ColumnsSheet from './ColumnsSheet.vue'
import FilterPanel from './FilterPanel.vue'
import { badPattern, clearFilters, clearSelection, counts, filters, invertSelection, isFiltered, selectAll, selected, selecting, visible } from './list'
import { pauseSession, resumeSession, startAll, stopAll } from './mutations'
import SearchBar from './SearchBar.vue'
import SortSheet from './SortSheet.vue'
import Speeds from './Speeds.vue'
import TorrentList from './TorrentList.vue'
import TorrentTable from './TorrentTable.vue'

const query = matchMedia('(min-width: 1024px)')
const wide = ref(query.matches)
const onChange = () => (wide.value = query.matches)
onMounted(() => query.addEventListener('change', onChange))
onBeforeUnmount(() => query.removeEventListener('change', onChange))

const sheet = ref<'' | 'menu' | 'filters' | 'sort' | 'columns'>('')
const searching = ref(!!filters.text)
function closeSearch() {
  searching.value = false
  filters.text = ''
}
function menu(run: () => unknown) {
  sheet.value = ''
  void run()
}
/** Errors come first: "is something wrong?" must not need scrolling. */
const quick = computed(() => (['all', 'errored', ...statusFilters.filter((f) => f !== 'all' && f !== 'errored')] as const).filter((f) =>
  f === filters.status || f === 'all' || (['errored', 'downloading', 'seeding', 'active', 'stopped'].includes(f) && counts.value.status[f])))
/** Filters the quick row cannot show. */
const deeper = computed(() => [filters.category, filters.tag, filters.tracker].filter((f) => f !== null).length)
const showBulk = computed(() => (wide.value ? selected.value.length > 0 : selecting.value))
const title = computed(() => (selecting.value && !wide.value ? t('torrents.selected', { n: selected.value.length }) : t('common.torrents')))
</script>

<template>
  <Page :title flush>
    <template #actions>
      <template v-if="wide">
        <Speeds />
        <SearchBar class="desk-search" />
        <button type="button" class="icon-btn" :aria-label="t('torrents.columns')" :title="t('torrents.columns')" @click="sheet = 'columns'"><Columns3 /></button>
        <button type="button" class="icon-btn" :aria-label="t('common.more')" :title="t('common.more')" @click="sheet = 'menu'"><Ellipsis /></button>
      </template>
      <template v-else-if="selecting">
        <button type="button" class="icon-btn" :aria-label="t('torrents.selectAll')" @click="selectAll"><CheckCheck /></button>
        <button type="button" class="icon-btn" :aria-label="t('torrents.invert')" @click="invertSelection"><SquareDashed /></button>
        <button type="button" class="icon-btn" :aria-label="t('torrents.endSelection')" @click="clearSelection"><X /></button>
      </template>
      <template v-else>
        <button type="button" class="icon-btn" :aria-label="t('torrents.searchBy')" :aria-pressed="searching" @click="searching ? closeSearch() : (searching = true)"><ListFilter /></button>
        <button type="button" class="icon-btn" :aria-label="t('common.more')" @click="sheet = 'menu'"><Ellipsis /></button>
      </template>
      <button v-if="wide || !selecting" type="button" class="icon-btn" :aria-label="t('torrents.addTorrent')" :title="t('torrents.addTorrent')" @click="openAdd()"><Plus /></button>
    </template>

    <template v-if="!wide" #sub>
      <SearchBar v-if="searching" autofocus class="phone-search" />
      <div class="row tools">
        <button type="button" class="icon-btn" :aria-label="deeper ? t('torrents.filtersActive', { n: deeper }) : t('torrents.filters')" :aria-pressed="deeper > 0" @click="sheet = 'filters'"><SlidersHorizontal /></button>
        <div class="chips grow" role="group" :aria-label="t('torrents.status')">
          <button v-for="f in quick" :key="f" type="button" class="quick" :class="{ alarm: f === 'errored' }" :aria-pressed="filters.status === f" @click="filters.status = f">
            {{ t(`torrents.filter_${f}`) }} <span class="num">{{ counts.status[f] }}</span>
          </button>
        </div>
        <button type="button" class="icon-btn" :aria-label="t('torrents.sortedBy', { column: columnLabel(ui.sort) })" @click="sheet = 'sort'"><ArrowDownUp /></button>
      </div>
    </template>

    <div :class="{ desk: wide }">
      <aside v-if="wide" :aria-label="t('torrents.filters')"><FilterPanel /></aside>
      <div class="body">
        <div v-if="store.server.session_state" class="row paused" role="status">
          <span class="grow">{{ t('torrents.sessionPaused') }}</span>
          <button type="button" class="btn ghost" @click="resumeSession">{{ t('torrents.resume') }}</button>
        </div>
        <Speeds v-if="!wide" class="summary" />
        <div v-else class="row count">
          <template v-if="showBulk">
            <span class="num">{{ t('torrents.selected', { n: selected.length }) }}</span>
            <BulkActions />
            <button type="button" class="btn ghost" @click="selectAll">{{ t('torrents.selectAll') }}</button>
            <button type="button" class="btn ghost" @click="invertSelection">{{ t('torrents.invert') }}</button>
            <button type="button" class="btn ghost" @click="clearSelection">{{ t('torrents.deselect') }}</button>
          </template>
          <template v-else>
            <span class="muted num">{{ isFiltered ? t('torrents.shownOf', { n: visible.length, total: counts.status.all }) : t('torrents.count', { n: counts.status.all }) }}</span>
            <button v-if="isFiltered" type="button" class="btn ghost" @click="clearFilters">{{ t('torrents.clearFilters') }}</button>
          </template>
        </div>

        <p v-if="!store.ready" class="muted loading" role="status">{{ t('common.loading') }}</p>
        <Empty v-else-if="!counts.status.all" :title="t('torrents.emptyTitle')" :text="t('torrents.emptyText')">
          <button type="button" class="btn primary" @click="openAdd()">{{ t('torrents.addTorrent') }}</button>
        </Empty>
        <Empty v-else-if="!visible.length" :title="t('torrents.noMatch')" :text="t(badPattern ? 'torrents.badPattern' : 'torrents.noMatchText')">
          <button type="button" class="btn" @click="clearFilters">{{ t('torrents.clearFilters') }}</button>
        </Empty>
        <TorrentTable v-else-if="wide" />
        <TorrentList v-else />
      </div>
    </div>

    <div v-if="!wide && showBulk" class="bar"><BulkActions /></div>

    <Sheet v-if="sheet === 'menu'" :title="t('common.torrents')" @close="sheet = ''">
      <MenuItem v-if="!wide" :icon="ListChecks" :label="t('torrents.selectTorrents')" @click="menu(() => (selecting = true))" />
      <MenuItem :icon="Play" :label="t('torrents.startAll')" @click="menu(startAll)" />
      <MenuItem :icon="Square" :label="t('torrents.stopAll')" @click="menu(stopAll)" />
      <MenuItem v-if="store.server.session_state" :icon="Play" :label="t('torrents.resumeSession')" @click="menu(resumeSession)" />
      <MenuItem v-else :icon="Pause" :label="t('torrents.pauseSession')" :hint="t('torrents.pauseHint')" @click="menu(pauseSession)" />
    </Sheet>
    <Sheet v-if="sheet === 'filters' && !wide" :title="t('torrents.filters')" @close="sheet = ''">
      <FilterPanel />
      <template #footer>
        <button v-if="isFiltered" type="button" class="btn" @click="clearFilters">{{ t('torrents.clearFilters') }}</button>
        <button type="button" class="btn primary" @click="sheet = ''">{{ t('torrents.show', { n: visible.length }) }}</button>
      </template>
    </Sheet>
    <SortSheet v-if="sheet === 'sort'" @close="sheet = ''" />
    <ColumnsSheet v-if="sheet === 'columns'" @close="sheet = ''" />
  </Page>
</template>

<style scoped>
.phone-search { padding: 0 var(--s4) var(--s1); }
.tools { gap: var(--s1); padding: 0 var(--s2) 0 6px; border-bottom: 1px solid var(--line); }
.tools .chips { gap: 0; mask-image: linear-gradient(90deg, #000 calc(100% - 20px), transparent); }
.quick { flex: none; min-height: var(--tap); padding: 0 10px; color: var(--muted); font-size: 14px; font-weight: 500; white-space: nowrap; }
.quick:last-child { margin-right: var(--s4); }
.quick .num { font-weight: 400; }
.quick[aria-pressed='true'] { color: var(--text); font-weight: 650; }
.quick.alarm { color: var(--danger); }
.quick:focus-visible { outline-offset: -4px; }
.summary { padding: var(--s1) var(--s1) 0 var(--s4); }
.paused { padding: var(--s1) var(--s2) var(--s1) var(--s4); background: var(--surface); color: var(--queued); font-weight: 550; }
.loading { padding: var(--s5) var(--s4); }
/* Replaces the bottom navigation while selecting. */
.bar { position: fixed; z-index: 11; inset: auto 0 0; background: var(--bg); border-top: 1px solid var(--line); padding-bottom: env(safe-area-inset-bottom); }

.desk { display: grid; grid-template-columns: 240px minmax(0, 1fr); height: calc(100dvh - 56px); border-top: 1px solid var(--line); }
.desk aside { overflow-y: auto; padding: var(--s3); border-right: 1px solid var(--line); }
.desk .body { display: flex; flex-direction: column; min-height: 0; }
.desk-search { width: min(420px, 38vw); margin: 0 var(--s3); }
.count { min-height: 44px; padding: 0 var(--s3) 0 var(--s4); gap: var(--s1); }
.count > :first-child { margin-right: var(--s2); }
</style>
