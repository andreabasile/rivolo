<script setup lang="ts">
import { computed, ref } from 'vue'
import { Copy, Eye, EyeOff } from 'lucide-vue-next'
import { post } from '@/lib/api'
import { appPrefs, loadAppPrefs } from '@/lib/app-prefs'
import { ask, attempt, copy } from '@/lib/feedback'
import { t } from '@/lib/i18n'

defineOptions({ inheritAttrs: false })

/** The key changes at once, not with the other settings. */
const key = computed<string>(() => appPrefs.value.web_ui_api_key)
const visible = ref(false)
const masked = computed(() => `${key.value.slice(0, 4)}${'•'.repeat(12)}${key.value.slice(-6)}`)

async function rotate() {
  if (key.value && !(await ask({ title: t('settings.keyRotate'), text: t('settings.keyRotateText'), confirm: t('settings.keyRotate'), danger: true }))) return
  await attempt(async () => {
    await post('app/rotateAPIKey')
    await loadAppPrefs()
  }, t('settings.keyReady'))
}
async function remove() {
  if (!(await ask({ title: t('settings.keyDeleteTitle'), text: t('settings.keyDeleteText'), confirm: t('common.delete'), danger: true }))) return
  await attempt(async () => {
    await post('app/deleteAPIKey')
    await loadAppPrefs()
  }, t('settings.keyDeleted'))
}
</script>

<template>
  <div v-if="key" class="key row">
    <code class="mono grow break">{{ visible ? key : masked }}</code>
    <button type="button" class="icon-btn" :aria-label="t(visible ? 'settings.hideValue' : 'settings.showValue')" @click="visible = !visible"><EyeOff v-if="visible" /><Eye v-else /></button>
    <button type="button" class="icon-btn" :aria-label="t('common.copy')" @click="copy(key)"><Copy /></button>
  </div>
  <div class="actions row">
    <button type="button" class="btn" @click="rotate">{{ t(key ? 'settings.keyRotate' : 'settings.keyGenerate') }}</button>
    <button v-if="key" type="button" class="btn ghost delete" @click="remove">{{ t('common.delete') }}</button>
  </div>
</template>

<style scoped>
.key { gap: 0; margin-bottom: var(--s2); padding-left: var(--s3); border-radius: var(--radius); background: var(--surface); }
.delete { color: var(--danger); }
</style>
