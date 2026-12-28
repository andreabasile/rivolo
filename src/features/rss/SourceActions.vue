<script setup lang="ts">
import { computed, ref } from 'vue'
import { CheckCheck, Copy, Ellipsis, ListChecks, Pencil, RefreshCw, Trash2 } from 'lucide-vue-next'
import { useRouter } from 'vue-router'
import { post } from '@/lib/api'
import { ask, copy } from '@/lib/feedback'
import { t } from '@/lib/i18n'
import MenuItem from '@/ui/MenuItem.vue'
import Sheet from '@/ui/Sheet.vue'
import FeedSheet from './FeedSheet.vue'
import { change, isInside, markAllRead, nodes, refreshItem, type FeedNode } from './feeds'

/** Header buttons for the open feed or folder; a null source is the Unread list. */
const { source } = defineProps<{ source: FeedNode | null; canSelect: boolean }>()
const emit = defineEmits<{ select: []; markedRead: [] }>()
const router = useRouter()
const sheet = ref<'menu' | 'edit' | null>(null)
const path = computed(() => source?.path ?? '')
const unread = computed(() => source ? source.unread : nodes.value.reduce((n, x) => n + (x.feed ? x.unread : 0), 0))

async function markRead() {
  if (await markAllRead(path.value)) emit('markedRead')
}
function pick(run: () => unknown) {
  sheet.value = null
  void run()
}
async function remove() {
  const node = source!
  const feeds = nodes.value.filter((n) => n.feed && isInside(n.path, node.path)).length
  const answer = await ask({
    title: t(node.feed ? 'rss.removeFeed' : 'rss.removeFolder', { name: node.name }),
    text: node.feed ? t('rss.removeFeedText') : feeds ? t('rss.removeFolderText', { n: feeds }) : undefined,
    confirm: t('common.remove'), danger: true,
  })
  if (answer && await change(() => post('rss/removeItem', { path: node.path }), t('rss.removed'))) await router.replace('/rss')
}
</script>

<template>
  <button type="button" class="icon-btn" :aria-label="t('rss.markRead')" :title="t('rss.markRead')" :disabled="!unread" @click="markRead"><CheckCheck /></button>
  <button type="button" class="icon-btn" :aria-label="t('rss.actions')" :title="t('rss.actions')" @click="sheet = 'menu'"><Ellipsis /></button>
  <Sheet v-if="sheet === 'menu'" :title="source?.name ?? t('rss.unread')" @close="sheet = null">
    <MenuItem :label="source ? t('rss.update') : t('rss.updateAll')" :icon="RefreshCw" @click="pick(() => refreshItem(path))" />
    <MenuItem :label="t('rss.select')" :icon="ListChecks" :disabled="!canSelect" @click="pick(() => emit('select'))" />
    <template v-if="source">
      <MenuItem :label="source.feed ? t('rss.editFeed') : t('rss.editFolder')" :icon="Pencil" @click="sheet = 'edit'" />
      <MenuItem v-if="source.feed" :label="t('rss.copyUrl')" :icon="Copy" @click="pick(() => copy(source!.feed!.url))" />
      <MenuItem :label="t('common.remove')" :icon="Trash2" danger @click="pick(remove)" />
    </template>
  </Sheet>
  <FeedSheet v-if="sheet === 'edit' && source" :kind="source.feed ? 'feed' : 'folder'" :node="source" @close="sheet = null" />
</template>
