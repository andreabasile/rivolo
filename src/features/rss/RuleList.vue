<script setup lang="ts">
import { computed } from 'vue'
import { attempt, toast } from '@/lib/feedback'
import { t } from '@/lib/i18n'
import Toggle from '@/ui/Toggle.vue'
import { ruleRoute } from './routes'
import { rules, updateRule, type Rule } from './rules'

defineProps<{ current?: string }>()
// Same order in which qBittorrent tries them.
const list = computed(() => Object.entries(rules.value).sort(([a, x], [b, y]) => x.priority - y.priority || a.localeCompare(b)))

const summary = (rule: Rule) => `${rule.mustContain || t('rss.anyTitle')} · ${t('rss.feedCount', { n: rule.affectedFeeds.length })}`
const enable = (name: string, enabled: boolean) => attempt(async () => {
  if (!await updateRule(name, (rule) => ({ ...rule, enabled }))) toast(t('rss.ruleGone'), { error: true })
})
</script>

<template>
  <ul class="list">
    <li v-for="[name, rule] in list" :key="name" class="row" :class="{ current: current === name }">
      <RouterLink class="grow" :to="ruleRoute(name)" :aria-current="current === name ? 'page' : undefined">
        <span class="name break" :class="{ muted: !rule.enabled }">{{ name }}</span>
        <span class="muted small truncate summary">{{ summary(rule) }}</span>
      </RouterLink>
      <Toggle class="switch" :model-value="rule.enabled" :label="t('rss.enableRule', { name })" @update:model-value="enable(name, $event)" />
    </li>
  </ul>
</template>

<style scoped>
.list { padding: 0 var(--s4); }
.row { gap: var(--s4); }
a { padding: var(--s3) 0; color: inherit; text-decoration: none; }
.name { display: block; font-weight: 550; }
.summary { display: block; }
/* The rule name is already next to the switch. */
.switch :deep(.grow) { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
@media (min-width: 1024px) {
  .list { padding: 0 var(--s2); }
  .list > * { border: 0; }
  .row { padding: 0 var(--s3); border-radius: var(--radius); }
  a { padding: var(--s2) 0; }
  .current { background: var(--brand-soft); }
}
@media (hover: hover) { .row:not(.current):hover { background: var(--surface); } }
</style>
