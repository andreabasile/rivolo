<script setup lang="ts">
import { ref } from 'vue'
import { ArrowDown, ArrowUp } from 'lucide-vue-next'
import { t } from '@/lib/i18n'
import { ui } from '@/lib/ui-prefs'
import Sheet from '@/ui/Sheet.vue'
import { columnLabel, columns } from './columns'

defineEmits<{ close: [] }>()
const common = ['added_on', 'name', 'status', 'progress', 'dlspeed', 'upspeed', 'eta', 'size', 'ratio', 'priority']
// state_icon sorts exactly like status.
const rest = columns.map((c) => c.id).filter((id) => !common.includes(id) && id !== 'state_icon')
const more = ref(rest.includes(ui.sort))
const label = (id: string) => (id === 'priority' ? t('torrents.queueOrder') : columnLabel(id))
</script>

<template>
  <Sheet :title="t('torrents.sortBy')" @close="$emit('close')">
    <div class="row order">
      <button type="button" class="btn" :aria-pressed="!ui.sortDesc" @click="ui.sortDesc = false"><ArrowUp aria-hidden="true" />{{ t('torrents.ascending') }}</button>
      <button type="button" class="btn" :aria-pressed="ui.sortDesc" @click="ui.sortDesc = true"><ArrowDown aria-hidden="true" />{{ t('torrents.descending') }}</button>
    </div>
    <div role="radiogroup" :aria-label="t('torrents.sortBy')">
      <label v-for="id in more ? [...common, ...rest] : common" :key="id" class="row option">
        <span class="grow">{{ label(id) }}</span>
        <input v-model="ui.sort" type="radio" name="sort" :value="id" />
      </label>
    </div>
    <button v-if="!more" type="button" class="btn block ghost" @click="more = true">{{ t('torrents.moreFields') }}</button>
  </Sheet>
</template>

<style scoped>
.order { margin-bottom: var(--s2); }
.order .btn { flex: 1; color: var(--muted); }
.order .btn[aria-pressed='true'] { background: var(--brand-soft); color: var(--brand); }
.option { min-height: var(--tap); cursor: pointer; }
.option input { width: 20px; height: 20px; accent-color: var(--brand); }
</style>
