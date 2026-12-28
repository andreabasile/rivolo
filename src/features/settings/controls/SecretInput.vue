<script setup lang="ts">
import { ref } from 'vue'
import { Eye, EyeOff } from 'lucide-vue-next'
import { t } from '@/lib/i18n'

defineProps<{ id?: string; placeholder?: string; disabled?: boolean; invalid?: boolean }>()
const model = defineModel<string>({ required: true })
const visible = ref(false)
</script>

<template>
  <span class="secret">
    <input :id v-model="model" class="input" :type="visible ? 'text' : 'password'" autocomplete="new-password" autocapitalize="off" spellcheck="false" :placeholder :disabled :aria-invalid="invalid || undefined" />
    <button type="button" class="icon-btn" :disabled :aria-label="t(visible ? 'settings.hideValue' : 'settings.showValue')" @click="visible = !visible"><EyeOff v-if="visible" /><Eye v-else /></button>
  </span>
</template>

<style scoped>
.secret { position: relative; display: block; }
.input { padding-right: calc(var(--tap) + 4px); }
.icon-btn { position: absolute; right: 0; top: 0; color: var(--muted); }
</style>
