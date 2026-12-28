<script setup lang="ts">
import { computed } from 'vue'
import { CircleAlert, Folder, Inbox, LoaderCircle, Rss } from 'lucide-vue-next'
import { t } from '@/lib/i18n'
import { nodes } from './feeds'
import { sourceRoute } from './routes'

defineProps<{ /** path of the open item, '' for Unread */ current?: string }>()
const total = computed(() => nodes.value.reduce((n, x) => n + (x.feed ? x.unread : 0), 0))
</script>

<template>
  <ul class="list">
    <li>
      <RouterLink class="item" :to="sourceRoute(null)" :aria-current="current === '' ? 'page' : undefined">
        <Inbox aria-hidden="true" /><span class="grow">{{ t('rss.unread') }}</span>
        <span class="num count">{{ total || '' }}</span>
      </RouterLink>
    </li>
    <li v-for="node in nodes" :key="node.path">
      <RouterLink class="item" :to="sourceRoute(node)" :style="{ '--depth': Math.min(node.depth, 6) }" :aria-current="current === node.path ? 'page' : undefined">
        <Folder v-if="!node.feed" aria-hidden="true" />
        <LoaderCircle v-else-if="node.feed.isLoading" class="spin" aria-hidden="true" />
        <CircleAlert v-else-if="node.feed.hasError" class="error" aria-hidden="true" />
        <Rss v-else aria-hidden="true" />
        <span class="grow">
          <span class="name" :class="{ strong: node.feed && node.unread }">{{ node.name }}</span>
          <span v-if="node.feed?.hasError && !node.feed.isLoading" class="error small">{{ t('rss.feedError') }}</span>
        </span>
        <span v-if="node.unread" class="num count"><span aria-hidden="true">{{ node.unread }}</span><span class="sr-only">{{ t('rss.unreadCount', { n: node.unread }) }}</span></span>
      </RouterLink>
    </li>
  </ul>
</template>

<style scoped>
.item { display: flex; align-items: center; gap: var(--s3); min-height: 52px; padding: var(--s2) 0 var(--s2) calc(var(--depth, 0) * 20px); color: inherit; text-decoration: none; }
.item > svg { color: var(--muted); }
.item > svg.error, .error { color: var(--danger); }
.name { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; }
.strong { font-weight: 550; }
.count { color: var(--muted); font-size: 14px; }
.spin { animation: spin 1s linear infinite; }
@keyframes spin { to { transform: rotate(1turn); } }
@media (min-width: 1024px) {
  .list > * { border: 0; }
  .item { min-height: 36px; padding: 6px var(--s3) 6px calc(var(--s3) + var(--depth, 0) * 16px); border-radius: var(--radius); }
  .item > svg { width: 16px; height: 16px; }
  .item[aria-current] { background: var(--brand-soft); color: var(--brand); }
  .item[aria-current] > svg:not(.error), .item[aria-current] .count { color: inherit; }
}
@media (hover: hover) { .item:not([aria-current]):hover { background: var(--surface); } }
</style>
