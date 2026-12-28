<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { Ban, Copy, ScrollText, SlidersHorizontal, Trash2 } from 'lucide-vue-next'
import { get } from '@/lib/api'
import { copy } from '@/lib/feedback'
import { date } from '@/lib/format'
import { lang, t } from '@/lib/i18n'
import { offline } from '@/lib/sync'
import { ui } from '@/lib/ui-prefs'
import Empty from '@/ui/Empty.vue'
import Page from '@/ui/Page.vue'
import Sheet from '@/ui/Sheet.vue'
import Tabs from '@/ui/Tabs.vue'
import Toggle from '@/ui/Toggle.vue'
import { filterMessages, filterPeers, levelName, levels, type LogMessage, type LogPeer } from './log'

const STEP = 200
const tab = ref<'messages' | 'blocked'>('messages')
const query = ref('')
const limit = ref(STEP)
const loaded = reactive({ messages: false, blocked: false })
const choosing = ref(false)
const failed = ref(false)
const messages = ref<LogMessage[]>([])
const peers = ref<LogPeer[]>([])
/** Highest id fetched so far, per list: the server only sends newer ones. */
const last = { messages: -1, blocked: -1 }

let timer: ReturnType<typeof setTimeout> | undefined
let gone = false
let run = 0
async function pull() {
  clearTimeout(timer)
  const mine = ++run
  const which = tab.value
  if (!document.hidden) {
    try {
      const params = { last_known_id: last[which] }
      const fresh = which === 'messages' ? await get<LogMessage[]>('log/main', params) : await get<LogPeer[]>('log/peers', params)
      if (mine !== run || gone) return
      if (which === 'messages') messages.value = [...messages.value, ...(fresh as LogMessage[])]
      else peers.value = [...peers.value, ...(fresh as LogPeer[])]
      last[which] = Math.max(last[which], ...fresh.map((entry) => entry.id))
      loaded[which] = true
      failed.value = false
    } catch {
      if (mine !== run || gone) return
      failed.value = true
    }
  }
  timer = setTimeout(pull, 3000)
}
onMounted(pull)
onUnmounted(() => { gone = true; clearTimeout(timer) })
watch(tab, () => { limit.value = STEP; void pull() })
watch(query, () => (limit.value = STEP))
// Ids start again from zero when qBittorrent restarts.
watch(offline, (off) => {
  if (off) return
  messages.value = []
  peers.value = []
  last.messages = last.blocked = -1
  void pull()
})

const rows = computed(() => tab.value === 'messages'
  ? filterMessages(messages.value, ui.logLevels, query.value).map((m) => ({ id: m.id, at: m.timestamp, tag: levelName(m.type), text: m.message, copy: m.message }))
  : filterPeers(peers.value, query.value).map((p) => ({ id: p.id, at: p.timestamp, tag: p.blocked ? 'blocked' : 'banned', text: p.reason ? `${p.ip} · ${p.reason}` : p.ip, copy: p.ip })))
const total = computed(() => (tab.value === 'messages' ? messages.value : peers.value).length)

const toggleLevel = (type: number) =>
  (ui.logLevels = ui.logLevels.includes(type) ? ui.logLevels.filter((x) => x !== type) : [...ui.logLevels, type].sort((a, b) => a - b))
const filtered = computed(() => ui.logLevels.length < levels.length)
/** Rows copy on tap, unless the click just ended a text selection. */
const copyRow = (text: string) => { if (getSelection()?.isCollapsed ?? true) void copy(text) }
const copyAll = () => copy(rows.value.map((r) => `${ui.dateFormat === 'auto' ? new Date(r.at * 1000).toLocaleString(lang.value) : date(r.at)}\t${t(`system.${r.tag}`)}\t${r.text}`).join('\n'))
/** Only empties this view, like the stock WebUI: qBittorrent keeps its log. */
const clear = () => (tab.value === 'messages' ? (messages.value = []) : (peers.value = []))
</script>

<template>
  <Page :title="t('system.log')" back="/more">
    <template #actions>
      <button type="button" class="icon-btn" :aria-label="t('system.copyShown')" :title="t('system.copyShown')" :disabled="!rows.length" @click="copyAll"><Copy /></button>
      <button type="button" class="icon-btn" :aria-label="t('system.clearView')" :title="t('system.clearView')" :disabled="!total" @click="clear"><Trash2 /></button>
    </template>
    <template #sub>
      <Tabs v-model="tab" class="tabs" :label="t('system.log')" :tabs="[{ id: 'messages', label: t('system.messages') }, { id: 'blocked', label: t('system.blockedIps') }]" />
      <div class="bar">
        <input v-model="query" type="search" class="input" :placeholder="t('system.searchLog')" :aria-label="t('system.searchLog')" autocapitalize="off" autocomplete="off" />
        <button v-if="tab === 'messages'" type="button" class="icon-btn" :aria-label="filtered ? t('system.levelsActive', { n: ui.logLevels.length }) : t('system.levels')" :title="t('system.levels')" :aria-pressed="filtered" @click="choosing = true"><SlidersHorizontal /></button>
      </div>
    </template>
    <p v-if="rows.length" class="muted small num count">{{ t('system.logCount', { shown: Math.min(limit, rows.length), total }) }} · {{ t('system.copyHint') }}</p>
    <ol v-if="rows.length" class="list">
      <li v-for="row in rows.slice(0, limit)" :key="row.id">
        <button type="button" class="entry" :title="t('common.copy')" @click="copyRow(row.copy)">
          <span class="muted small num">{{ date(row.at) }}</span>
          <span class="small tag" :class="row.tag">{{ t(`system.${row.tag}`) }}</span>
          <span class="break text">{{ row.text }}</span>
        </button>
      </li>
    </ol>
    <button v-if="rows.length > limit" type="button" class="btn block older" @click="limit += STEP">{{ t('system.showOlder') }}</button>
    <Empty v-if="!loaded[tab] && failed" :icon="ScrollText" :title="t('common.networkError')"><button type="button" class="btn" @click="pull">{{ t('common.retry') }}</button></Empty>
    <p v-else-if="!loaded[tab]" class="muted">{{ t('common.loading') }}</p>
    <Empty v-else-if="total && !rows.length" :icon="ScrollText" :title="t('system.noLogMatch')" :text="t('system.noLogMatchHint')" />
    <Empty v-else-if="!total" :icon="tab === 'blocked' ? Ban : ScrollText" :title="t(tab === 'blocked' ? 'system.noBlocked' : 'system.noMessages')" :text="t(tab === 'blocked' ? 'system.noBlockedHint' : 'system.noMessagesHint')" />
    <Sheet v-if="choosing" :title="t('system.levels')" @close="choosing = false">
      <div class="list">
        <Toggle v-for="level in levels" :key="level.type" :model-value="ui.logLevels.includes(level.type)" :label="t(`system.${level.name}`)" @update:model-value="toggleLevel(level.type)" />
      </div>
    </Sheet>
  </Page>
</template>

<style scoped>
.bar { display: flex; align-items: center; gap: var(--s2); padding: var(--s3) var(--s4); border-bottom: 1px solid var(--line); }
.entry { display: grid; grid-template-columns: auto 1fr; column-gap: var(--s3); align-items: baseline; width: 100%; padding: var(--s3) 0; text-align: left; user-select: text; }
.text { grid-column: 1 / 3; margin-top: 2px; }
.tag { font-weight: 600; }
.normal { color: var(--muted); font-weight: 400; }
.info { color: var(--up); }
.warning { color: var(--warn); }
.critical, .blocked, .banned { color: var(--danger); }
.older { margin-top: var(--s4); }
@media (min-width: 1024px) {
  .tabs { padding-inline: var(--s5); }
  .bar { padding-inline: var(--s5); }
  .bar .input { max-width: 320px; }
  .entry { grid-template-columns: 190px 90px 1fr; padding: var(--s2) 0; }
  .text { grid-column: auto; margin: 0; }
}
@media (hover: hover) { .entry:hover { background: var(--surface); } }
</style>
