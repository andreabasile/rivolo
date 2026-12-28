<script setup lang="ts">
import { computed, ref } from 'vue'
import { post } from '@/lib/api'
import { duration } from '@/lib/format'
import { t } from '@/lib/i18n'
import type { Torrent } from '@/lib/types'
import Field from '@/ui/Field.vue'
import MenuItem from '@/ui/MenuItem.vue'
import { act } from './index'
import { NO_LIMIT, USE_DEFAULT, common, joinHashes, shareMode, type ShareMode } from './selection'

const { torrents } = defineProps<{ torrents: Torrent[] }>()
const emit = defineEmits<{ done: [] }>()

const same = (['ratio_limit', 'seeding_time_limit', 'inactive_seeding_time_limit', 'max_ratio', 'max_seeding_time',
  'max_inactive_seeding_time', 'share_limits_mode', 'share_limit_action'] as const)
  .every((key) => common(torrents, key) !== undefined)
const first = torrents[0]!
const mode = ref<ShareMode>(same ? shareMode(first) : 'default')
const custom = mode.value === 'custom'
const initial = (limit: number): number | '' => (custom && limit >= 0 ? limit : '')
const ratio = ref(initial(first.ratio_limit))
const seeding = ref(initial(first.seeding_time_limit))
const inactive = ref(initial(first.inactive_seeding_time_limit))
const limitsMode = ref(custom ? first.share_limits_mode : 'Default')
const action = ref(custom ? first.share_limit_action : 'Default')
const showEmpty = ref(false)
const isEmpty = computed(() => ratio.value === '' && seeding.value === '' && inactive.value === '')

// duration() reads 100 days and more as "unknown".
const readable = (minutes: number | '') => (minutes && minutes < 144_000 ? duration(minutes * 60) : undefined)

async function save() {
  const isCustom = mode.value === 'custom'
  if (isCustom && isEmpty.value) return void (showEmpty.value = true)
  const other = mode.value === 'default' ? USE_DEFAULT : NO_LIMIT
  const limit = (value: number | '') => (isCustom && value !== '' ? value : other)
  const done = await act(() => post('torrents/setShareLimits', {
    hashes: joinHashes(torrents),
    ratioLimit: limit(ratio.value),
    seedingTimeLimit: limit(seeding.value),
    inactiveSeedingTimeLimit: limit(inactive.value),
    shareLimitsMode: isCustom ? limitsMode.value : 'Default',
    shareLimitAction: isCustom ? action.value : 'Default',
  }), t('actions.saved'))
  if (done) emit('done')
}
</script>

<template>
  <form id="action-form" @submit.prevent="save">
    <p v-if="!same" class="muted small">{{ t('actions.shareMixed') }}</p>
    <ul class="list">
      <li><MenuItem :label="t('actions.shareDefault')" :hint="t('actions.shareDefaultHint')" :checked="mode === 'default'" @click="mode = 'default'" /></li>
      <li><MenuItem :label="t('actions.shareNone')" :hint="t('actions.shareNoneHint')" :checked="mode === 'none'" @click="mode = 'none'" /></li>
      <li><MenuItem :label="t('actions.shareCustom')" :checked="mode === 'custom'" @click="mode = 'custom'" /></li>
    </ul>
    <div v-if="mode === 'custom'" class="col custom">
      <Field :label="t('actions.ratio')" :error="showEmpty && isEmpty ? t('actions.shareEmpty') : undefined">
        <input v-model.number="ratio" class="input num" type="number" inputmode="decimal" min="0" step="0.01" :placeholder="t('actions.noLimit')" />
      </Field>
      <Field :label="t('actions.seedingTime')" :hint="readable(seeding)">
        <input v-model.number="seeding" class="input num" type="number" inputmode="numeric" min="0" max="2147483647" step="1" :placeholder="t('actions.noLimit')" />
      </Field>
      <Field :label="t('actions.inactiveTime')" :hint="readable(inactive)">
        <input v-model.number="inactive" class="input num" type="number" inputmode="numeric" min="0" max="2147483647" step="1" :placeholder="t('actions.noLimit')" />
      </Field>
      <Field :label="t('actions.when')">
        <select v-model="limitsMode" class="select">
          <option value="Default">{{ t('actions.modeDefault') }}</option>
          <option value="MatchAny">{{ t('actions.modeAny') }}</option>
          <option value="MatchAll">{{ t('actions.modeAll') }}</option>
        </select>
      </Field>
      <Field :label="t('actions.then')">
        <select v-model="action" class="select">
          <option value="Default">{{ t('actions.actionDefault') }}</option>
          <option value="Stop">{{ t('actions.actionStop') }}</option>
          <option value="Remove">{{ t('actions.actionRemove') }}</option>
          <option value="RemoveWithContent">{{ t('actions.actionRemoveWithContent') }}</option>
          <option value="EnableSuperSeeding">{{ t('actions.actionSuperSeeding') }}</option>
        </select>
      </Field>
    </div>
  </form>
</template>

<style scoped>
.custom { padding-top: var(--s4); border-top: 1px solid var(--line); }
</style>
