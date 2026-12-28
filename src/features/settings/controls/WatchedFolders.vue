<script setup lang="ts">
import { ref, watch } from 'vue'
import { Plus, Trash2 } from 'lucide-vue-next'
import { t } from '@/lib/i18n'
import Field from '@/ui/Field.vue'
import PathInput from '@/ui/PathInput.vue'
import { change, read } from '../draft'
import Picker from './Picker.vue'

defineOptions({ inheritAttrs: false })

/** scan_dirs: folder -> 1 (default save location), 0 (the folder itself) or a path. */
type Target = 0 | 1 | string
interface Row { id: number; folder: string; kind: 'default' | 'same' | 'other'; other: string }
defineProps<{ disabled?: boolean }>()

let nextId = 0
const toRows = (dirs: Record<string, Target>): Row[] => Object.entries(dirs).map(([folder, target]) =>
  ({ id: nextId++, folder, kind: target === 1 ? 'default' : target === 0 ? 'same' : 'other', other: typeof target === 'string' ? target : '' }))
const toDirs = (list: Row[]): Record<string, Target> => Object.fromEntries(list
  .filter((row) => row.folder.trim())
  .map((row) => [row.folder.trim(), row.kind === 'default' ? 1 : row.kind === 'same' ? 0 : row.other.trim()]))

const rows = ref(toRows(read('scan_dirs')))
watch(rows, (list) => change('scan_dirs', toDirs(list)), { deep: true })
// Reload after a save or a discard, but not while the user is typing.
watch(() => read('scan_dirs'), (dirs) => { if (JSON.stringify(dirs) !== JSON.stringify(toDirs(rows.value))) rows.value = toRows(dirs) })
const add = () => rows.value.push({ id: nextId++, folder: '', kind: 'default', other: '' })
</script>

<template>
  <ul class="list">
    <li v-for="(row, index) in rows" :key="row.id" class="col">
      <div class="top">
        <Field :label="t('settings.folder')" class="grow"><PathInput v-model="row.folder" placeholder="/downloads/watch" :disabled /></Field>
        <button type="button" class="icon-btn" :disabled :aria-label="t('settings.folderRemove', { name: row.folder })" @click="rows.splice(index, 1)"><Trash2 /></button>
      </div>
      <Field :label="t('settings.folderTarget')">
        <Picker v-model="row.kind" :disabled>
          <option value="default">{{ t('settings.folderDefault') }}</option>
          <option value="same">{{ t('settings.folderSame') }}</option>
          <option value="other">{{ t('settings.folderOther') }}</option>
        </Picker>
      </Field>
      <Field v-if="row.kind === 'other'" :label="t('settings.folderOtherPath')"><PathInput v-model="row.other" :disabled /></Field>
    </li>
  </ul>
  <button type="button" class="btn add" :disabled @click="add"><Plus />{{ t('settings.folderAdd') }}</button>
</template>

<style scoped>
li { gap: var(--s3); padding: var(--s3) 0; }
li:first-child { padding-top: 0; }
.top { display: flex; align-items: flex-end; gap: var(--s1); }
.add { align-self: flex-start; }
.top .icon-btn { color: var(--muted); }
</style>
