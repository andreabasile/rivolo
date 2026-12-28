<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { dismiss, pending, toasts } from '@/lib/feedback'
import { t } from '@/lib/i18n'
import { X } from 'lucide-vue-next'
import Field from './Field.vue'
import Sheet from './Sheet.vue'
import Toggle from './Toggle.vue'

const value = ref('')
const checked = ref(false)
const remember = ref(false)
const canRemember = computed(() => {
  const option = pending.ask?.check?.remember
  return !!option && checked.value !== option.saved
})
watch(() => pending.ask, (ask) => {
  value.value = ask?.input?.value ?? ''
  checked.value = ask?.check?.value ?? false
  remember.value = false
})
const layer = useTemplateRef('layer')
// Re-opening the popover moves toasts above any modal dialog opened meanwhile.
watch(toasts, async (list) => {
  await nextTick()
  if (layer.value?.matches(':popover-open')) layer.value.hidePopover()
  if (list.length) layer.value?.showPopover()
}, { deep: true })
const submit = () => pending.resolve({ value: value.value, checked: checked.value, remember: canRemember.value && remember.value })
</script>

<template>
  <Sheet v-if="pending.ask" :key="pending.ask.title" :title="pending.ask.title" @close="pending.resolve(null)">
    <form id="ask" class="col" @submit.prevent="submit">
      <p v-if="pending.ask.text" class="muted break">{{ pending.ask.text }}</p>
      <Field v-if="pending.ask.input" :label="pending.ask.input.label">
        <textarea v-if="pending.ask.input.multiline" v-model="value" class="textarea" autofocus :placeholder="pending.ask.input.placeholder" />
        <input v-else v-model="value" class="input" autofocus :type="pending.ask.input.type ?? 'text'" :placeholder="pending.ask.input.placeholder" />
      </Field>
      <Toggle v-if="pending.ask.check" v-model="checked" :label="pending.ask.check.label" />
      <Toggle v-if="canRemember" v-model="remember" :label="pending.ask.check!.remember!.label" />
    </form>
    <template #footer>
      <button type="button" class="btn" @click="pending.resolve(null)">{{ t('common.cancel') }}</button>
      <button form="ask" class="btn" :class="pending.ask.danger ? 'danger' : 'primary'">{{ pending.ask.confirm }}</button>
    </template>
  </Sheet>
  <div ref="layer" class="toasts" popover="manual" aria-live="polite">
    <div v-for="x in toasts" :key="x.id" class="toast row" :class="{ error: x.error }" :role="x.error ? 'alert' : undefined">
      <span class="grow break">{{ x.text }}</span>
      <button v-if="x.action" type="button" @click="x.action.run(); dismiss(x.id)">{{ x.action.label }}</button>
      <button type="button" class="dismiss" :aria-label="t('common.close')" @click="dismiss(x.id)"><X /></button>
    </div>
  </div>
</template>

<style scoped>
/* Not styled as display:grid when closed, or the popover would never hide. */
.toasts { border: 0; background: none; width: auto; position: fixed; inset: auto 0 calc(var(--nav-h) + env(safe-area-inset-bottom) + var(--toast-offset, 0px) + 12px); padding: 0 var(--s4); pointer-events: none; }
.toasts:popover-open { display: grid; justify-items: center; gap: var(--s2); }
.toast { pointer-events: auto; max-width: 440px; padding: var(--s3) var(--s4); border-radius: var(--radius); background: var(--text); color: var(--bg); font-size: 14px; }
.toast.error { background: var(--danger); color: var(--on-danger); }
.toast button { font-weight: 650; padding: var(--s1) var(--s2); }
.toast .dismiss { display: grid; place-items: center; width: 44px; height: 44px; margin: -12px -14px -12px 0; padding: 0; }
@media (min-width: 1024px) { .toasts { bottom: calc(var(--toast-offset, 0px) + 24px); } }
</style>
