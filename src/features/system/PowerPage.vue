<script setup lang="ts">
import { Power } from 'lucide-vue-next'
import { t } from '@/lib/i18n'
import Empty from '@/ui/Empty.vue'
import { power } from './power'

const reload = () => location.reload()
</script>

<template>
  <main aria-live="polite">
    <Empty :icon="Power" :title="t(`system.power-${power}`)" :text="t(`system.power-${power}-text`)">
      <button v-if="power === 'back'" type="button" class="btn primary" @click="reload">{{ t('system.open') }}</button>
    </Empty>
  </main>
</template>
