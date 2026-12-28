<script setup lang="ts">
import { Copy } from 'lucide-vue-next'
import { copy } from '@/lib/feedback'
import { t } from '@/lib/i18n'
export interface Fact { label: string; value: string | number; title?: string; /** long value on its own line */ long?: boolean; copy?: boolean; links?: boolean }
/** Label and value rows split by hairlines. */
defineProps<{ facts: Fact[] }>()
/** Odd entries are the URLs. */
const split = (text: string) => text.split(/(https?:\/\/[^\s<>"]+)/)
</script>

<template>
  <dl>
    <div v-for="fact in facts" :key="fact.label" :class="{ long: fact.long }" :title="fact.title">
      <dt class="muted">{{ fact.label }}</dt>
      <dd class="num">
        <span class="break text">
          <template v-if="fact.links"><template v-for="(part, i) in split(String(fact.value))" :key="i"><a v-if="i % 2" :href="part" target="_blank" rel="noopener noreferrer">{{ part }}</a><template v-else>{{ part }}</template></template></template>
          <template v-else>{{ fact.value }}</template>
        </span>
        <button v-if="fact.copy" type="button" class="icon-btn" :aria-label="`${t('common.copy')}: ${fact.label}`" @click="copy(String(fact.value))"><Copy /></button>
      </dd>
    </div>
  </dl>
</template>

<style scoped>
dl > div { display: flex; align-items: center; justify-content: space-between; gap: var(--s4); min-height: 40px; padding: var(--s2) 0; border-bottom: 1px solid var(--line); }
dl > div:last-child { border-bottom: 0; }
dt { flex: none; max-width: 55%; }
dd { display: flex; align-items: center; min-width: 0; text-align: right; }
.long { flex-direction: column; align-items: stretch; gap: 0; }
.long dt { max-width: none; font-size: 13px; }
.long dd { justify-content: space-between; gap: var(--s2); text-align: left; }
.text { white-space: pre-wrap; min-width: 0; }
.icon-btn { margin: -8px -12px -8px 0; color: var(--muted); }
.icon-btn svg.lucide { width: 16px; height: 16px; }
@media (min-width: 1024px) { dl > div { min-height: 36px; padding: 6px 0; } .icon-btn { margin-right: -8px; } }
</style>
