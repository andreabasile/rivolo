<script setup lang="ts">
import { onMounted, useTemplateRef } from 'vue'
import { Regex } from 'lucide-vue-next'
import { t } from '@/lib/i18n'
import { searchFields } from './filters'
import { badPattern, filters } from './list'

const { autofocus } = defineProps<{ autofocus?: boolean }>()
const input = useTemplateRef('input')
onMounted(() => autofocus && input.value?.focus())
</script>

<template>
  <div class="search">
    <div class="row box" :class="{ bad: badPattern }">
      <input ref="input" v-model="filters.text" type="search" enterkeyhint="search" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false"
        :placeholder="t('torrents.searchBy')" :aria-label="t('torrents.searchBy')" :aria-invalid="badPattern" />
      <select v-model="filters.field" :aria-label="t('torrents.searchField')">
        <option v-for="f in searchFields" :key="f" :value="f">{{ t(`torrents.field_${f}`) }}</option>
      </select>
      <button type="button" class="icon-btn" :aria-pressed="filters.regex" :aria-label="t('torrents.regex')" :title="t('torrents.regex')" @click="filters.regex = !filters.regex"><Regex /></button>
    </div>
    <p v-if="badPattern" class="small" role="alert">{{ t('torrents.badPattern') }}</p>
  </div>
</template>

<style scoped>
.search { position: relative; }
.box { gap: 0; background: var(--surface); border: 1px solid transparent; border-radius: var(--radius); }
.box:focus-within { border-color: var(--brand); }
.box.bad { border-color: var(--danger); }
input, select { min-height: calc(var(--tap) - 2px); border: 0; background: none; font-size: 16px; outline: none; }
input { flex: 1; min-width: 0; padding: 0 var(--s3); }
select { max-width: 40%; padding: 0 var(--s1); font-size: 13px; color: var(--muted); text-overflow: ellipsis; cursor: pointer; }
select:focus-visible { outline: 2px solid var(--brand); border-radius: var(--radius); }
.icon-btn { height: calc(var(--tap) - 2px); }
p { padding: var(--s1) 0; color: var(--danger); }
@media (min-width: 1024px) {
  input { font-size: 14px; }
  p { position: absolute; top: 100%; background: var(--bg); padding: 2px var(--s2); }
}
</style>
