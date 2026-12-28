<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, useTemplateRef, watch } from 'vue'
import { ArrowDown, ArrowUp, Check, Download, Ellipsis, Plug, RotateCw, Search, SlidersHorizontal, Square, TriangleAlert, X } from 'lucide-vue-next'
import { bytes, number } from '@/lib/format'
import { lang, t } from '@/lib/i18n'
import Empty from '@/ui/Empty.vue'
import MenuItem from '@/ui/MenuItem.vue'
import Page from '@/ui/Page.vue'
import Sheet from '@/ui/Sheet.vue'
import Tabs from '@/ui/Tabs.vue'
import FilterSheet from './FilterSheet.vue'
import PluginsSheet from './PluginsSheet.vue'
import ResultSheet from './ResultSheet.vue'
import { downloadResult, sent } from './download'
import { activeJob, closeJob, jobs, repeatJob, restored, selectJob, startJob, stopJob, watchJobs } from './jobs'
import { categories, chosenCategory, chosenPlugins, loadPlugins, pluginLabel, plugins, pluginsError, pythonMissing, usablePlugins } from './plugins'
import { searchPrefs } from './prefs'
import { emptyFilter, failedPlugins, filterResults, hostOf, sortResults, type SearchResult, type SortKey } from './results'

const query = ref(activeJob.value?.pattern ?? '')
const sheet = ref<'plugins' | 'filter' | 'options'>()
const picked = ref<SearchResult>()
const starting = ref(false)
const input = useTemplateRef('input')

const onVisibility = () => watchJobs(!document.hidden)
onMounted(() => {
  void loadPlugins()
  watchJobs(true)
  document.addEventListener('visibilitychange', onVisibility)
})
onUnmounted(() => {
  watchJobs(false)
  document.removeEventListener('visibilitychange', onVisibility)
})

// The field follows the open search, unless the user is typing in it.
watch(() => activeJob.value?.id, () => {
  if (activeJob.value && document.activeElement !== input.value) query.value = activeJob.value.pattern
})
watch(categories, (list) => {
  if (plugins.value && !list.some((c) => c.id === chosenCategory.value)) chosenCategory.value = 'all'
})
watch(plugins, (list) => {
  const known = ['enabled', 'all'].includes(chosenPlugins.value) || list?.some((p) => p.name === chosenPlugins.value)
  if (list && !known) chosenPlugins.value = 'enabled'
})

const canStop = computed(() => !!activeJob.value?.running && !activeJob.value.stopped && activeJob.value.pattern === query.value.trim())
async function submit() {
  if (canStop.value) return stopJob(activeJob.value!)
  const pattern = query.value.trim()
  if (!pattern || starting.value) return
  starting.value = true
  input.value?.blur()
  await startJob(pattern, chosenCategory.value, chosenPlugins.value)
  starting.value = false
}

const activeTab = computed({ get: () => String(activeJob.value?.id), set: (id) => selectJob(Number(id)) })
const tabs = computed(() => jobs.value.map((job) => {
  const unread = job === activeJob.value ? 0 : job.total - job.seen
  return { id: String(job.id), label: unread > 0 ? `${job.pattern} (+${number(unread)})` : job.pattern }
}))

const strip = useTemplateRef<{ $el: HTMLElement }>('strip')
watch(activeTab, async () => {
  await nextTick()
  const tab = strip.value?.$el.querySelector('[aria-selected="true"]')
  tab?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}, { flush: 'post' })

const visible = computed(() => {
  const job = activeJob.value
  if (!job) return []
  return sortResults(filterResults(job.rows, job.filter, searchPrefs.namesOnly ? job.pattern : ''), searchPrefs.sort, searchPrefs.desc)
})
const filtering = computed(() => {
  const f = activeJob.value?.filter
  return searchPrefs.namesOnly || (!!f && !!(f.text.trim() || f.minSeeds || f.maxSeeds || f.minSize || f.maxSize))
})
function resetFilters() {
  if (activeJob.value) activeJob.value.filter = emptyFilter()
  searchPrefs.namesOnly = false
}

const status = computed(() => {
  const job = activeJob.value!
  const total = Math.max(job.total, job.rows.length)
  const found = filtering.value
    ? t('search.filtered', { shown: number(visible.value.length), count: t('search.results', { n: total, count: number(total) }) })
    : t('search.results', { n: total, count: number(total) })
  if (job.stopped) return `${t('search.stopped')} · ${found}`
  if (!job.running) return found
  return total ? `${t('search.searching')} ${found}` : t('search.searching')
})
const failure = computed(() => {
  if (!activeJob.value?.error) return ''
  const names = failedPlugins(activeJob.value.error).map(pluginLabel)
  return names.length ? t('search.pluginFailed', { names: names.join(', ') }) : t('search.someFailed')
})

// Thousands of rows are possible: render a slice that grows on scroll.
const STEP = 100
const limit = ref(STEP)
const sentinel = useTemplateRef('sentinel')
watch([() => activeJob.value?.id, () => ({ ...activeJob.value?.filter }), () => ({ ...searchPrefs })], () => (limit.value = STEP))
const observer = new IntersectionObserver(async ([entry]) => {
  if (!entry?.isIntersecting) return
  limit.value += STEP
  await nextTick()
  // Observing again fires once more if the sentinel is still in view.
  if (sentinel.value) {
    observer.unobserve(sentinel.value)
    observer.observe(sentinel.value)
  }
}, { rootMargin: '600px' })
watch(sentinel, (el) => {
  observer.disconnect()
  if (el) observer.observe(el)
})
onUnmounted(() => observer.disconnect())

const columns: { key: SortKey; label: string }[] = [
  { key: 'fileName', label: 'common.name' }, { key: 'fileSize', label: 'search.size' }, { key: 'nbSeeders', label: 'search.seeds' },
  { key: 'nbLeechers', label: 'search.leechers' }, { key: 'engineName', label: 'search.site' }, { key: 'pubDate', label: 'search.published' },
]
function sortBy(key: SortKey) {
  if (searchPrefs.sort === key) searchPrefs.desc = !searchPrefs.desc
  else Object.assign(searchPrefs, { sort: key, desc: key !== 'fileName' && key !== 'engineName' })
}

const count = (n: number) => (n < 0 ? '–' : number(n))
const day = (unix: number) => (unix > 0 ? new Date(unix * 1000).toLocaleDateString(lang.value, { dateStyle: 'medium' }) : '')
const site = (r: SearchResult) => (r.engineName ? pluginLabel(r.engineName) : hostOf(r.siteUrl))

async function closeAll() {
  sheet.value = undefined
  for (const job of [...jobs.value]) await closeJob(job)
}
function run(action: typeof stopJob) {
  sheet.value = undefined
  if (activeJob.value) void action(activeJob.value)
}
</script>

<template>
  <Page :title="t('search.title')">
    <template #actions>
      <button type="button" class="icon-btn" :aria-label="t('search.plugins')" :title="t('search.plugins')" @click="sheet = 'plugins'"><Plug /></button>
    </template>

    <Empty v-if="pluginsError && !plugins && !jobs.length" :icon="TriangleAlert" :title="t('search.loadError')">
      <button type="button" class="btn" @click="loadPlugins()">{{ t('common.retry') }}</button>
    </Empty>
    <p v-else-if="!plugins || !restored" class="muted">{{ t('common.loading') }}</p>
    <template v-else>
      <template v-if="!plugins.length">
        <Empty v-if="pythonMissing" :icon="TriangleAlert" :title="t('search.noPython')" :text="t('search.noPythonText')" :class="{ compact: jobs.length }">
          <RouterLink class="btn link" to="/settings/advanced">{{ t('search.openSettings') }}</RouterLink>
        </Empty>
        <Empty v-else :icon="Plug" :title="t('search.noPlugins')" :text="t('search.noPluginsText')" :class="{ compact: jobs.length }">
          <button type="button" class="btn primary" @click="sheet = 'plugins'">{{ t('search.installTitle') }}</button>
        </Empty>
      </template>

      <form v-else role="search" @submit.prevent="submit">
        <input ref="input" v-model="query" class="input" type="search" enterkeyhint="search" autocomplete="off" :placeholder="t('search.placeholder')" :aria-label="t('search.placeholder')" />
        <button class="btn submit" :class="{ primary: !canStop }" :disabled="!canStop && (!query.trim() || starting || !usablePlugins.length)">
          <component :is="canStop ? Square : Search" aria-hidden="true" />{{ canStop ? t('search.stop') : t('search.start') }}
        </button>
        <select v-model="chosenCategory" class="select" :aria-label="t('search.category')">
          <option v-for="c in categories" :key="c.id" :value="c.id">{{ c.name }}</option>
        </select>
        <select v-model="chosenPlugins" class="select" :aria-label="t('search.plugin')">
          <option value="enabled">{{ t('search.enabledPlugins') }}</option>
          <option value="all">{{ t('search.allPlugins') }}</option>
          <hr />
          <option v-for="p in plugins.filter((x) => x.enabled)" :key="p.name" :value="p.name">{{ p.fullName }}</option>
        </select>
        <p v-if="!usablePlugins.length" class="off small">
          {{ t('search.allDisabled') }} <button type="button" class="text" @click="sheet = 'plugins'">{{ t('search.plugins') }}</button>
        </p>
      </form>

      <Empty v-if="plugins.length && !jobs.length" :icon="Search" :title="t('search.noSearches')" :text="t('search.noSearchesText')" />

      <template v-if="activeJob">
        <Tabs ref="strip" v-model="activeTab" class="tabs" :tabs :label="t('search.searches')" />
        <div class="row bar">
          <p class="grow muted small num" role="status">{{ status }}</p>
          <input v-model="activeJob.filter.text" class="input quick" type="search" :placeholder="t('search.filterName')" :aria-label="t('search.filterName')" />
          <button type="button" class="icon-btn" :aria-pressed="filtering" :aria-label="t('search.filter')" :title="t('search.filter')" @click="sheet = 'filter'"><SlidersHorizontal /></button>
          <button type="button" class="icon-btn" :aria-label="t('search.options')" :title="t('search.options')" @click="sheet = 'options'"><Ellipsis /></button>
          <button type="button" class="icon-btn" :aria-label="t('search.close')" :title="t('search.close')" @click="closeJob(activeJob)"><X /></button>
        </div>

        <details v-if="failure" class="failure small">
          <summary><TriangleAlert aria-hidden="true" /><span class="grow">{{ failure }}</span><span class="muted">{{ t('search.details') }}</span></summary>
          <pre class="mono">{{ activeJob.error }}</pre>
        </details>

        <template v-if="visible.length">
          <div class="head grid">
            <button v-for="c in columns" :key="c.key" type="button" :class="c.key" :aria-pressed="searchPrefs.sort === c.key" @click="sortBy(c.key)">
              {{ t(c.label) }}<component :is="searchPrefs.desc ? ArrowDown : ArrowUp" v-if="searchPrefs.sort === c.key" :aria-label="searchPrefs.desc ? t('search.descending') : t('search.ascending')" />
            </button>
          </div>
          <ul class="list">
            <li v-for="r in visible.slice(0, limit)" :key="r.id">
              <button type="button" class="result grid" @click="picked = r">
                <span class="fileName break">{{ r.fileName }}</span>
                <span class="fileSize num">{{ r.fileSize < 0 ? '–' : bytes(r.fileSize) }}</span>
                <span class="nbSeeders num" :class="{ good: r.nbSeeders > 0 }"><ArrowUp aria-hidden="true" />{{ count(r.nbSeeders) }}<span class="sr-only"> {{ t('search.seeds') }}</span></span>
                <span class="nbLeechers num"><ArrowDown aria-hidden="true" />{{ count(r.nbLeechers) }}<span class="sr-only"> {{ t('search.leechers') }}</span></span>
                <span class="engineName truncate">{{ site(r) }}</span>
                <span class="pubDate num">{{ day(r.pubDate) }}</span>
              </button>
              <button type="button" class="icon-btn" :disabled="sent.has(r.fileUrl)" :aria-label="sent.has(r.fileUrl) ? t('search.downloaded') : t('search.downloadName', { name: r.fileName })" @click="downloadResult(r)">
                <component :is="sent.has(r.fileUrl) ? Check : Download" />
              </button>
            </li>
          </ul>
          <div v-if="visible.length > limit" ref="sentinel" class="sentinel" />
        </template>
        <Empty v-else-if="activeJob.total > activeJob.rows.length" class="compact" :title="t('common.loading')" />
        <Empty v-else-if="activeJob.rows.length" class="compact" :title="t('search.noMatches')">
          <button type="button" class="btn" @click="resetFilters">{{ t('search.resetFilters') }}</button>
        </Empty>
        <Empty v-else-if="activeJob.running" class="compact" :title="t('search.searching')" :text="t('search.waiting')" />
        <Empty v-else class="compact" :title="t('search.noResults')" :text="t('search.noResultsText')">
          <button type="button" class="btn" @click="repeatJob(activeJob)">{{ t('search.again') }}</button>
        </Empty>
      </template>
    </template>

    <PluginsSheet v-if="sheet === 'plugins'" @close="sheet = undefined" />
    <FilterSheet v-if="sheet === 'filter' && activeJob" :filter="activeJob.filter" @close="sheet = undefined" @reset="resetFilters" />
    <Sheet v-if="sheet === 'options' && activeJob" :title="activeJob.pattern" @close="sheet = undefined">
      <MenuItem v-if="activeJob.running" :icon="Square" :label="t('search.stopSearch')" @click="run(stopJob)" />
      <MenuItem :icon="RotateCw" :label="t('search.again')" @click="run(repeatJob)" />
      <MenuItem :icon="X" :label="t('search.close')" @click="run(closeJob)" />
      <MenuItem v-if="jobs.length > 1" :icon="X" :label="t('search.closeAll')" @click="closeAll" />
    </Sheet>
    <ResultSheet v-if="picked" :result="picked" @close="picked = undefined" />
  </Page>
</template>

<style scoped>
form { display: grid; grid-template-columns: 1fr 1fr; gap: var(--s2); }
form > .input { grid-area: 1 / 1 / 2 / -1; padding-right: 120px; }
.submit { grid-area: 1 / 2; justify-self: end; min-width: 104px; }
.select { text-overflow: ellipsis; }
.off { grid-column: 1 / -1; color: var(--warn); }
.text { font-weight: 600; text-decoration: underline; min-height: 32px; }
.link { text-decoration: none; }
.compact { padding-top: var(--s6); }

.tabs { margin: var(--s3) calc(-1 * var(--s4)) 0; }
.bar { gap: 0; margin-right: calc(-1 * var(--s2)); min-height: 52px; }
.quick { display: none; }

.failure { padding-bottom: var(--s3); }
summary { display: flex; align-items: center; gap: var(--s2); min-height: 32px; cursor: pointer; }
summary svg { width: 16px; height: 16px; color: var(--warn); }
pre { max-height: 240px; overflow: auto; margin-top: var(--s2); padding: var(--s3); border-radius: var(--radius); background: var(--surface); white-space: pre-wrap; overflow-wrap: anywhere; font-size: 12px; }

.head { display: none; }
li { display: flex; align-items: center; margin-right: calc(-1 * var(--s2)); }
.result { display: grid; grid-template-columns: auto auto auto minmax(0, 1fr) auto; gap: 2px 10px; flex: 1; min-width: 0; padding: var(--s3) var(--s2) var(--s3) 0; text-align: left; font-size: 13px; color: var(--muted); }
.result .fileName { grid-column: 1 / -1; font-size: 15px; font-weight: 500; line-height: 1.35; color: var(--text); display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
.nbSeeders, .nbLeechers { display: inline-flex; align-items: center; gap: 2px; }
.result .nbSeeders svg, .result .nbLeechers svg { width: 13px; height: 13px; stroke-width: 2.25; }
.good { color: var(--down); font-weight: 550; }
li .icon-btn:disabled { color: var(--down); opacity: 1; }
.sentinel { height: 1px; }

@media (min-width: 1024px) {
  form { grid-template-columns: minmax(0, 1fr) 180px 200px auto; max-width: 960px; }
  form > .input { grid-area: 1 / 1; padding-right: var(--s3); }
  .submit { grid-area: 1 / 4; }
  .tabs { margin-inline: 0; }
  .tabs { padding-inline: 0; }
  .quick { display: block; width: 220px; margin-right: var(--s2); }
  .head { display: grid; }
  .grid { grid-template-columns: minmax(0, 1fr) 90px 72px 84px 150px 110px; gap: var(--s4); align-items: center; }
  .head { padding: 0 calc(var(--tap) - var(--s2)) 0 0; border-bottom: 1px solid var(--line); }
  .head button { display: flex; align-items: center; gap: var(--s1); min-height: 32px; font-size: 13px; font-weight: 550; color: var(--muted); white-space: nowrap; }
  .head button[aria-pressed='true'] { color: var(--text); }
  .head svg { width: 14px; height: 14px; }
  .head :is(.fileSize, .nbSeeders, .nbLeechers) { justify-content: flex-end; }
  .result { padding: var(--s2) 0; }
  .result .fileName { grid-column: auto; font-size: 14px; }
  .result :is(.fileSize, .nbSeeders, .nbLeechers) { justify-content: flex-end; text-align: right; }
  .result :is(.nbSeeders, .nbLeechers) svg { display: none; }
}
@media (max-width: 359px) { .result .pubDate { display: none; } }
@media (hover: hover) and (min-width: 1024px) { li:hover { background: var(--surface); } }
</style>
