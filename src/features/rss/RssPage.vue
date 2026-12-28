<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, useTemplateRef, watch } from 'vue'
import { CopyPlus, Download, Ellipsis, Eraser, FilePlus2, FolderPlus, ListChecks, Newspaper, Pencil, Plus, RefreshCw, Rss, Trash2, Upload } from 'lucide-vue-next'
import { useRoute, useRouter } from 'vue-router'
import { t } from '@/lib/i18n'
import Empty from '@/ui/Empty.vue'
import MenuItem from '@/ui/MenuItem.vue'
import Page from '@/ui/Page.vue'
import Sheet from '@/ui/Sheet.vue'
import Tabs from '@/ui/Tabs.vue'
import ArticleList from './ArticleList.vue'
import ArticleView from './ArticleView.vue'
import FeedSheet from './FeedSheet.vue'
import FeedTree from './FeedTree.vue'
import PrefSwitch from './PrefSwitch.vue'
import RuleEditor from './RuleEditor.vue'
import RuleList from './RuleList.vue'
import RuleMatches from './RuleMatches.vue'
import SourceActions from './SourceActions.vue'
import { changing, listEntries, markArticlesRead, nodes, parentPath, refreshItem, reload, start, status, stop } from './feeds'
import { parseView, ruleRoute } from './routes'
import { cloneRule, exportRules, forgetEpisodes, importRules, newRule, removeRule, renameRule } from './ruleActions'
import { loadRules, rules, rulesStatus } from './rules'

const route = useRoute()
const router = useRouter()
const view = computed(() => parseView(route.params.pathMatch as string | string[] | undefined))
const inRules = computed(() => view.value.kind === 'rules' || view.value.kind === 'rule')

const media = matchMedia('(min-width: 1024px)')
const desktop = ref(media.matches)
const onMedia = () => { desktop.value = media.matches }

const fetchRules = () => loadRules().catch(() => {})
onMounted(() => {
  media.addEventListener('change', onMedia)
  start()
})
onUnmounted(() => {
  media.removeEventListener('change', onMedia)
  stop()
})
watch(inRules, (yes) => yes && void fetchRules(), { immediate: true })

const tab = computed({
  get: () => (inRules.value ? 'rules' : 'feeds'),
  set: (id) => void router.push(id === 'rules' ? '/rss/rules' : '/rss'),
})
const tabs = computed(() => [{ id: 'feeds' as const, label: t('rss.feeds') }, { id: 'rules' as const, label: t('rss.rules') }])

// Feeds and articles
/** undefined: the open feed or folder does not exist */
const source = computed(() => {
  const v = view.value
  if (v.kind === 'feed') return nodes.value.find((n) => n.feed?.uid === v.id)
  if (v.kind === 'folder') return nodes.value.find((n) => !n.feed && n.path === v.id)
  return null
})
const sourceName = computed(() => (source.value === null ? t('rss.unread') : source.value?.name ?? ''))
const articleKey = computed(() => (route.query.article == null ? '' : `${route.query.feed} ${route.query.article}`))
/** Articles read from the Unread list stay there until the list is left. */
const kept = ref(new Set<string>())
const entries = computed(() => {
  if (source.value === undefined) return []
  const all = listEntries(nodes.value, source.value)
  return source.value ? all : all.filter((e) => !e.article.isRead || kept.value.has(e.key))
})
const entry = computed(() => (articleKey.value ? listEntries(nodes.value, null).find((e) => e.key === articleKey.value) : undefined))
const selecting = ref(false)
watch(() => route.path, () => {
  kept.value = new Set()
  selecting.value = false
})
watch(() => entry.value?.key, () => {
  if (!entry.value) return
  kept.value.add(entry.value.key)
  void markArticlesRead([entry.value])
}, { immediate: true })

const adding = ref<'menu' | 'feed' | 'folder' | null>(null)
const parent = computed(() => (!source.value ? '' : source.value.feed ? parentPath(source.value.path) : source.value.path))

// Rules
const ruleName = computed(() => (view.value.kind === 'rule' ? view.value.id : ''))
const rule = computed(() => (Object.hasOwn(rules.value, ruleName.value) ? rules.value[ruleName.value] : undefined))
const rulesMenu = ref(false)
const ruleMenu = ref(false)
const ruleTab = ref<'settings' | 'matches'>('settings')
const ruleTabs = computed(() => [{ id: 'settings' as const, label: t('rss.settings') }, { id: 'matches' as const, label: t('rss.matches') }])
watch(ruleName, () => { ruleTab.value = 'settings' })
const editor = useTemplateRef<InstanceType<typeof RuleEditor>>('editor')
const picker = useTemplateRef('picker')

async function open(action: Promise<string | null>, replace = false) {
  rulesMenu.value = ruleMenu.value = false
  const name = await action
  if (name) await router[replace ? 'replace' : 'push'](ruleRoute(name))
}
async function remove() {
  ruleMenu.value = false
  if (await removeRule(ruleName.value)) await router.replace('/rss/rules')
}
function onFile(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (file) void importRules(file)
}

// Phones show one level at a time.
const level = computed(() => (desktop.value || view.value.kind === 'home' || view.value.kind === 'rules' ? 'top'
  : view.value.kind === 'rule' ? 'rule' : articleKey.value ? 'article' : 'source'))
</script>

<template>
  <Page v-if="level === 'top'" :title="t('rss.title')" flush>
    <template #actions>
      <template v-if="inRules">
        <button type="button" class="icon-btn" :aria-label="t('rss.newRule')" :title="t('rss.newRule')" @click="open(newRule())"><Plus /></button>
        <button type="button" class="icon-btn" :aria-label="t('rss.actions')" :title="t('rss.actions')" @click="rulesMenu = true"><Ellipsis /></button>
      </template>
      <template v-else>
        <button type="button" class="icon-btn" :aria-label="t('rss.updateAll')" :title="t('rss.updateAll')" :disabled="!nodes.length" @click="refreshItem('')"><RefreshCw /></button>
        <button type="button" class="icon-btn" :aria-label="t('common.add')" :title="t('common.add')" @click="adding = 'menu'"><Plus /></button>
      </template>
    </template>
    <template #sub><Tabs v-model="tab" class="tabs" :tabs :label="t('rss.sections')" /></template>

    <div class="body">
      <PrefSwitch v-if="inRules" pref="rss_auto_downloading_enabled" also="rss_processing_enabled" :label="t('rss.auto')" :hint="t('rss.autoOff')" :also-hint="t('rss.autoNoFeeds')" />
      <PrefSwitch v-else pref="rss_processing_enabled" :label="t('rss.processing')" :hint="t('rss.processingOff')" />

      <template v-if="inRules">
        <p v-if="rulesStatus === 'loading'" class="muted center">{{ t('common.loading') }}</p>
        <Empty v-else-if="rulesStatus === 'error'" :title="t('rss.rulesError')"><button type="button" class="btn" @click="fetchRules">{{ t('common.retry') }}</button></Empty>
        <Empty v-else-if="!Object.keys(rules).length" :icon="ListChecks" :title="t('rss.noRules')" :text="t('rss.noRulesText')">
          <button type="button" class="btn primary" @click="open(newRule())">{{ t('rss.newRule') }}</button>
        </Empty>
        <RuleList v-else-if="!desktop" />
        <div v-else class="panes rules">
          <div class="pane side"><RuleList :current="ruleName" /></div>
          <template v-if="rule">
            <div class="pane">
              <header class="row"><h2 class="grow truncate">{{ ruleName }}</h2><button type="button" class="icon-btn" :aria-label="t('rss.actions')" @click="ruleMenu = true"><Ellipsis /></button></header>
              <RuleEditor :key="ruleName" ref="editor" :name="ruleName" :rule />
            </div>
            <div class="pane">
              <header class="row"><h2 class="grow truncate">{{ t('rss.matches') }}</h2></header>
              <RuleMatches :key="ruleName" :name="ruleName" :rule :stale="!!editor?.dirty" />
            </div>
          </template>
          <div v-else class="pane wide"><Empty :icon="ListChecks" :title="ruleName ? t('rss.ruleGone') : t('rss.pickRule')" /></div>
        </div>
      </template>

      <template v-else>
        <p v-if="status === 'loading'" class="muted center">{{ t('common.loading') }}</p>
        <Empty v-else-if="status === 'error'" :title="t('rss.loadError')"><button type="button" class="btn" @click="reload">{{ t('common.retry') }}</button></Empty>
        <Empty v-else-if="!nodes.length" :icon="Rss" :title="t('rss.noFeeds')" :text="t('rss.noFeedsText')">
          <button type="button" class="btn primary" @click="adding = 'feed'">{{ t('rss.addFeed') }}</button>
        </Empty>
        <div v-else-if="!desktop" class="tree"><FeedTree /></div>
        <div v-else class="panes">
          <div class="pane side"><FeedTree :current="source === null ? '' : source?.path" /></div>
          <div class="pane">
            <template v-if="source !== undefined">
              <header class="row">
                <h2 class="grow truncate">{{ sourceName }}</h2>
                <SourceActions :source :can-select="!!entries.length" @select="selecting = true" @marked-read="kept = new Set()" />
              </header>
              <ArticleList v-model:selecting="selecting" :entries :source :current="articleKey" />
            </template>
            <Empty v-else-if="!changing" :title="t('rss.sourceGone')" :text="t('rss.sourceGoneText')" />
          </div>
          <div class="pane">
            <ArticleView v-if="entry" :key="entry.key" :entry />
            <Empty v-else-if="articleKey" :title="t('rss.goneTitle')" :text="t('rss.goneText')" />
            <Empty v-else :icon="Newspaper" :title="t('rss.pickArticle')" />
          </div>
        </div>
      </template>
    </div>
  </Page>

  <Page v-else-if="level === 'source'" :title="sourceName" back="/rss" flush>
    <template #actions><SourceActions v-if="source !== undefined" :source :can-select="!!entries.length" @select="selecting = true" @marked-read="kept = new Set()" /></template>
    <p v-if="status === 'loading'" class="muted center">{{ t('common.loading') }}</p>
    <Empty v-else-if="status === 'error'" :title="t('rss.loadError')"><button type="button" class="btn" @click="reload">{{ t('common.retry') }}</button></Empty>
    <ArticleList v-else-if="source !== undefined" v-model:selecting="selecting" :entries :source />
    <Empty v-else-if="!changing" :title="t('rss.sourceGone')" :text="t('rss.sourceGoneText')" />
  </Page>

  <Page v-else-if="level === 'article'" :title="sourceName" :back="route.path" flush>
    <ArticleView v-if="entry" :key="entry.key" :entry />
    <p v-else-if="status === 'loading'" class="muted center">{{ t('common.loading') }}</p>
    <Empty v-else :title="t('rss.goneTitle')" :text="t('rss.goneText')" />
  </Page>

  <Page v-else :title="ruleName" back="/rss/rules" flush>
    <template #actions><button v-if="rule" type="button" class="icon-btn" :aria-label="t('rss.actions')" @click="ruleMenu = true"><Ellipsis /></button></template>
    <template v-if="rule" #sub><Tabs v-model="ruleTab" :tabs="ruleTabs" :label="ruleName" /></template>
    <template v-if="rule">
      <RuleEditor v-show="ruleTab === 'settings'" :key="ruleName" ref="editor" :name="ruleName" :rule />
      <RuleMatches v-if="ruleTab === 'matches'" :name="ruleName" :rule :stale="!!editor?.dirty" />
    </template>
    <p v-else-if="rulesStatus === 'loading'" class="muted center">{{ t('common.loading') }}</p>
    <Empty v-else-if="rulesStatus === 'error'" :title="t('rss.rulesError')"><button type="button" class="btn" @click="fetchRules">{{ t('common.retry') }}</button></Empty>
    <Empty v-else :title="t('rss.ruleGone')" />
  </Page>

  <Sheet v-if="adding === 'menu'" :title="t('common.add')" @close="adding = null">
    <MenuItem :label="t('rss.addFeed')" :icon="FilePlus2" @click="adding = 'feed'" />
    <MenuItem :label="t('rss.addFolder')" :icon="FolderPlus" @click="adding = 'folder'" />
  </Sheet>
  <FeedSheet v-else-if="adding" :kind="adding" :parent @close="adding = null" />
  <Sheet v-if="rulesMenu" :title="t('rss.rules')" @close="rulesMenu = false">
    <MenuItem :label="t('rss.importRules')" :icon="Upload" @click="rulesMenu = false; picker?.click()" />
    <MenuItem :label="t('rss.exportRules')" :icon="Download" :disabled="!Object.keys(rules).length" @click="rulesMenu = false; exportRules()" />
  </Sheet>
  <Sheet v-if="ruleMenu && rule" :title="ruleName" @close="ruleMenu = false">
    <MenuItem :label="t('rss.renameRule')" :icon="Pencil" :disabled="!!editor?.dirty" :hint="editor?.dirty ? t('rss.saveFirst') : ''" @click="open(renameRule(ruleName), true)" />
    <MenuItem :label="t('rss.cloneRule')" :icon="CopyPlus" @click="open(cloneRule(ruleName))" />
    <MenuItem :label="t('rss.clearEpisodes')" :icon="Eraser" :disabled="!rule.previouslyMatchedEpisodes.length" @click="ruleMenu = false; forgetEpisodes(ruleName)" />
    <MenuItem :label="t('common.remove')" :icon="Trash2" danger @click="remove" />
  </Sheet>
  <input ref="picker" type="file" accept=".json,application/json" hidden @change="onFile" />
</template>

<style scoped>
.center { padding: var(--s6) var(--s4); text-align: center; }
.tree { padding: 0 var(--s4); }
@media (min-width: 1024px) {
  .body { display: flex; flex-direction: column; height: calc(100dvh - 57px - var(--tap)); }
  .tabs { padding-inline: var(--s5); }
  .panes { flex: 1; min-height: 0; display: grid; grid-template-columns: 240px minmax(300px, 380px) 1fr; }
  .panes.rules { grid-template-columns: 280px 1fr minmax(260px, 340px); }
  .pane { overflow-y: auto; min-width: 0; border-left: 1px solid var(--line); }
  .pane:first-child { border-left: 0; }
  .pane.wide { grid-column: 2 / -1; }
  .side { padding: var(--s2) var(--s2); }
  .side :deep(.list) { padding: 0; }
  .pane > header { min-height: 48px; padding: var(--s2) var(--s2) var(--s1) var(--s5); }
  .pane > header + .articles { min-height: calc(100% - 48px); }
}
</style>
