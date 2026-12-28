<script setup lang="ts">
import { t } from '@/lib/i18n'
/** Before the first answer: loading, or why there is none (polling keeps trying). */
defineProps<{ failed: boolean }>()
</script>

<template>
  <p class="muted" role="status">{{ t(failed ? 'detail.loadFailed' : 'common.loading') }}</p>
</template>
