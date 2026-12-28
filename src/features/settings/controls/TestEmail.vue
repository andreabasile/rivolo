<script setup lang="ts">
import { computed, ref } from 'vue'
import { post } from '@/lib/api'
import { attempt } from '@/lib/feedback'
import { t } from '@/lib/i18n'
import { draft } from '../draft'

defineOptions({ inheritAttrs: false })

defineProps<{ disabled?: boolean }>()
const busy = ref(false)
const unsaved = computed(() => Object.keys(draft).some((key) => key.startsWith('mail_')))
async function send() {
  busy.value = true
  await attempt(() => post('app/sendTestEmail'), t('settings.testSent'))
  busy.value = false
}
</script>

<template>
  <button type="button" class="btn send" :disabled="disabled || busy || unsaved" @click="send">{{ t('settings.testSend') }}</button>
  <p v-if="unsaved" class="muted small">{{ t('settings.testSaveFirst') }}</p>
</template>

<style scoped>
.send { align-self: flex-start; }
p { margin-top: var(--s2); }
</style>
