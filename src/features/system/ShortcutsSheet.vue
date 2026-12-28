<script setup lang="ts">
import { t } from '@/lib/i18n'
import Sheet from '@/ui/Sheet.vue'
import { shortcutsOpen } from './shortcuts'

const command = /Mac|iP/.test(navigator.platform) ? '⌘' : 'Ctrl'
const rows = [
  { keys: [[command, 'F'], ['/']], label: 'system.keyFind' },
  { keys: [[command, 'A']], label: 'system.keySelectAll' },
  { keys: [['Del']], label: 'system.keyDelete' },
  { keys: [['Shift', 'Del']], label: 'system.keyDeleteFiles' },
  { keys: [['Esc']], label: 'system.keyClose' },
  { keys: [['?']], label: 'system.keyHelp' },
]
</script>

<template>
  <Sheet :title="t('system.shortcuts')" @close="shortcutsOpen = false">
    <dl class="list">
      <div v-for="row in rows" :key="row.label" class="row">
        <dt class="grow">{{ t(row.label) }}</dt>
        <dd class="row">
          <template v-for="(combo, i) in row.keys" :key="i"><span v-if="i" class="muted small">{{ t('system.or') }}</span><kbd v-for="key in combo" :key="key">{{ key }}</kbd></template>
        </dd>
      </div>
    </dl>
  </Sheet>
</template>

<style scoped>
.list > .row { min-height: 44px; }
dd { gap: var(--s1); }
kbd { min-width: 24px; padding: 2px 6px; border-radius: 6px; background: var(--surface-2); font: 500 12px/1.5 var(--font); text-align: center; }
</style>
