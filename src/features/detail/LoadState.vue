<script setup lang="ts">
import { WifiOff } from 'lucide-vue-next'
import { t } from '@/lib/i18n'
import Empty from '@/ui/Empty.vue'
/** Before the first answer: loading, or a way to try again. */
defineProps<{ failed: boolean }>()
const emit = defineEmits<{ retry: [] }>()
</script>

<template>
  <Empty v-if="failed" :icon="WifiOff" :title="t('detail.loadFailed')">
    <button type="button" class="btn" @click="emit('retry')">{{ t('common.retry') }}</button>
  </Empty>
  <p v-else class="muted" role="status">{{ t('common.loading') }}</p>
</template>
