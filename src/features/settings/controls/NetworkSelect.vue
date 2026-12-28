<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { get } from '@/lib/api'
import { appPrefs } from '@/lib/app-prefs'
import { t } from '@/lib/i18n'
import { change, read } from '../draft'
import Picker from './Picker.vue'

/** Interface picker, and the picker of that interface's addresses. */
const { entry, id } = defineProps<{ entry: { key: string }; id: string; disabled?: boolean }>()
const isInterface = entry.key === 'current_network_interface'
const found = ref<{ name: string; value: string }[]>([])
const chosen = computed<string>(() => read('current_network_interface'))

watch(chosen, async (iface) => {
  const list = isInterface
    ? await get<{ name: string; value: string }[]>('app/networkInterfaceList').catch(() => [])
    : (await get<string[]>('app/networkInterfaceAddressList', { iface }).catch(() => [])).map((value) => ({ name: value, value }))
  if (iface === chosen.value) found.value = list
}, { immediate: true })

const options = computed(() => {
  const fixed = isInterface
    ? [{ name: t('settings.anyInterface'), value: '' }]
    : [{ name: t('settings.allAddresses'), value: '' }, { name: t('settings.allIPv4'), value: '0.0.0.0' }, { name: t('settings.allIPv6'), value: '::' }]
  const list = [...fixed, ...found.value]
  const current = read(entry.key)
  // A VPN interface that is down is not listed, but stays selected.
  if (!list.some((option) => option.value === current)) list.push({ name: (isInterface && appPrefs.value.current_interface_name) || current, value: current })
  return list
})

function pick(value: string) {
  change(entry.key, value)
  // Addresses belong to one interface.
  if (isInterface) change('current_interface_address', value === appPrefs.value.current_network_interface ? appPrefs.value.current_interface_address : '')
}
</script>

<template>
  <Picker :id :disabled :model-value="read(entry.key)" @update:model-value="pick(String($event))">
    <option v-for="option in options" :key="option.value" :value="option.value">{{ option.name }}</option>
  </Picker>
</template>
