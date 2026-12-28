<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { CircleAlert } from 'lucide-vue-next'
import { useRoute } from 'vue-router'
import { openAdd } from '@/features/add'
import { date } from '@/lib/format'
import { t } from '@/lib/i18n'
import Empty from '@/ui/Empty.vue'
import { isTorrentLink } from './article-html'
import { markArticlesRead, type Entry, type FeedNode } from './feeds'
import { articleRoute } from './routes'

const { entries, source } = defineProps<{ entries: Entry[]; source: FeedNode | null; current?: string }>()
const selecting = defineModel<boolean>('selecting', { required: true })
const route = useRoute()

const filter = ref('')
const picked = ref<string[]>([])
watch(() => source?.path, () => { filter.value = '' })
watch(selecting, () => { picked.value = [] })

const shown = computed(() => {
  const text = filter.value.trim().toLowerCase()
  return text ? entries.filter((e) => e.article.title?.toLowerCase().includes(text)) : entries
})
const chosen = computed(() => shown.value.filter((e) => picked.value.includes(e.key)))
const links = computed(() => chosen.value.map((e) => e.article.torrentURL?.trim() ?? '').filter(isTorrentLink))

function download() {
  openAdd({ urls: links.value.join('\n') })
  selecting.value = false
}
function markRead() {
  void markArticlesRead(chosen.value)
  selecting.value = false
}
</script>

<template>
  <div class="articles">
    <div class="filter"><input v-model="filter" class="input" type="search" autocapitalize="off" autocorrect="off" :placeholder="t('rss.filter')" :aria-label="t('rss.filter')" /></div>
    <p v-if="source?.feed?.hasError" class="row error small"><CircleAlert aria-hidden="true" /><span>{{ t('rss.feedErrorText') }}</span></p>
    <Empty v-if="!entries.length" :title="source ? t('rss.noArticles') : t('rss.noUnread')" :text="source ? t('rss.noArticlesText') : t('rss.noUnreadText')" />
    <p v-else-if="!shown.length" class="muted none">{{ t('rss.noMatch') }}</p>
    <ul v-else class="list">
      <li v-for="entry in shown" :key="entry.key">
        <component
          :is="selecting ? 'label' : 'RouterLink'" class="item" :class="{ unread: !entry.article.isRead }"
          v-bind="selecting ? {} : { to: articleRoute(route, entry), replace: !!route.query.article, 'aria-current': current === entry.key || undefined }"
        >
          <input v-if="selecting" v-model="picked" type="checkbox" :value="entry.key" />
          <span v-else class="dot" aria-hidden="true" />
          <span class="grow">
            <span class="title">{{ entry.article.title || t('rss.untitled') }}</span>
            <span class="muted small meta">
              <span v-if="!entry.article.isRead" class="sr-only">{{ t('rss.unread') }}, </span>
              <span v-if="!source?.feed" class="truncate">{{ entry.node.name }}</span>
              <span v-if="entry.time" class="num when">{{ date(entry.time / 1000) }}</span>
            </span>
          </span>
        </component>
      </li>
    </ul>
    <div v-if="selecting" class="bar">
      <div class="row">
        <span class="muted small grow">{{ t('rss.selected', { n: chosen.length }) }}</span>
        <button type="button" class="btn ghost" @click="selecting = false">{{ t('common.cancel') }}</button>
      </div>
      <div class="row wrap">
        <button type="button" class="btn" :disabled="!chosen.length" @click="markRead">{{ t('rss.markSelectedRead') }}</button>
        <button type="button" class="btn primary" :disabled="!links.length" @click="download">{{ t('rss.downloadCount', { n: links.length }) }}</button>
      </div>
    </div>
  </div>
</template>

<script lang="ts">
import { RouterLink } from 'vue-router'
export default { components: { RouterLink } }
</script>

<style scoped>
.filter { padding: 0 var(--s4) var(--s2); }
.error { margin: 0 var(--s4); padding: var(--s2) 0; color: var(--danger); align-items: flex-start; }
.error svg { width: 16px; height: 16px; margin-top: 1px; }
.none { padding: var(--s6) var(--s4); text-align: center; }
.list { padding: 0 var(--s4); }
.item { display: flex; gap: var(--s3); padding: var(--s3) 0; color: inherit; text-decoration: none; cursor: pointer; }
.title { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; color: var(--muted); }
.unread .title { color: var(--text); font-weight: 600; }
.dot { flex: none; width: 7px; height: 7px; margin-top: 7px; border-radius: 50%; }
.unread .dot { background: var(--brand); }
.item input { flex: none; width: 20px; height: 20px; margin-top: 1px; accent-color: var(--brand); }
.meta { display: flex; margin-top: 2px; }
.when { white-space: nowrap; }
.meta .truncate + .when::before { content: '\00a0·\00a0'; }
.bar { position: sticky; bottom: calc(var(--nav-h) + env(safe-area-inset-bottom)); display: grid; gap: var(--s1); padding: var(--s1) var(--s4) var(--s3); background: var(--bg); border-top: 1px solid var(--line); }
.wrap { flex-wrap: wrap; }
.wrap .btn { flex: 1; }
@media (min-width: 1024px) {
  .articles { min-height: 100%; display: flex; flex-direction: column; }
  .filter { position: sticky; top: 0; background: var(--bg); padding: var(--s1) var(--s3) var(--s2); z-index: 1; }
  .list { flex: 1; padding: 0 var(--s2); }
  .item { padding: 10px var(--s2); border-radius: var(--radius); }
  .item[aria-current] { background: var(--brand-soft); }
  .item[aria-current] .title { color: var(--text); }
  .bar { bottom: 0; }
}
@media (hover: hover) { .item:not([aria-current]):hover { background: var(--surface); } }
</style>
