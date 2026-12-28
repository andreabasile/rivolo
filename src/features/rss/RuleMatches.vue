<script setup lang="ts">
import { ref, watch } from 'vue'
import { get } from '@/lib/api'
import { t } from '@/lib/i18n'
import Empty from '@/ui/Empty.vue'
import type { Rule } from './rules'

/** Titles matching the saved rule, grouped by feed. */
const { name, rule } = defineProps<{ name: string; rule: Rule; stale: boolean }>()
const matches = ref<Record<string, string[]> | null>(null)
const failed = ref(false)

async function load() {
  failed.value = false
  const asked = rule
  try {
    const data = await get<Record<string, string[]>>('rss/matchingArticles', { ruleName: name })
    if (asked === rule) matches.value = data
  } catch {
    failed.value = true
  }
}
// Every save reloads the rules, so the object is a new one.
watch(() => rule, load, { immediate: true })
</script>

<template>
  <section>
    <p v-if="stale" class="muted small stale">{{ t('rss.matchesStale') }}</p>
    <Empty v-if="failed" :title="t('rss.matchesError')"><button type="button" class="btn" @click="load">{{ t('common.retry') }}</button></Empty>
    <p v-else-if="!matches" class="muted">{{ t('common.loading') }}</p>
    <Empty v-else-if="!Object.keys(matches).length" :title="t('rss.noMatches')" :text="t('rss.noMatchesText')" />
    <template v-for="(titles, feed) in matches ?? {}" v-else :key="feed">
      <h3 class="row"><span class="grow break">{{ feed }}</span><span class="num">{{ titles.length }}</span></h3>
      <ul class="list"><li v-for="(title, i) in titles" :key="i" class="break">{{ title }}</li></ul>
    </template>
  </section>
</template>

<style scoped>
section { padding: var(--s4); }
.stale { margin-bottom: var(--s4); }
h3 { padding-bottom: var(--s1); }
.list { margin-bottom: var(--s5); }
li { padding: var(--s3) 0; }
@media (min-width: 1024px) { section { padding: var(--s3) var(--s5) var(--s5); } li { padding: var(--s2) 0; } }
</style>
