<script setup lang="ts">
import { ref, useId } from 'vue'
import { get } from '@/lib/api'

defineOptions({ inheritAttrs: false })
/** Server path with directory suggestions (app/getDirectoryContent). */
const { mode = 'dirs' } = defineProps<{ mode?: 'dirs' | 'files' | 'all'; placeholder?: string; disabled?: boolean }>()
const model = defineModel<string>({ required: true })
const id = useId()
const options = ref<string[]>([])
let listed = ''

async function suggest() {
  const dir = model.value.slice(0, model.value.lastIndexOf('/') + 1)
  if (!dir || dir === listed) return
  listed = dir
  options.value = await get<string[]>('app/getDirectoryContent', { dirPath: dir, mode }).catch(() => [])
}
</script>

<template>
  <input v-bind="$attrs" v-model="model" class="input" :list="id" :placeholder :disabled autocomplete="off" autocapitalize="off" spellcheck="false" @input="suggest" @focus="suggest" />
  <datalist :id><option v-for="path in options" :key="path" :value="path" /></datalist>
</template>
