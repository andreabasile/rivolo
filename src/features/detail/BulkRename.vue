<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { post } from '@/lib/api'
import { attempt, toast } from '@/lib/feedback'
import { t } from '@/lib/i18n'
import Field from '@/ui/Field.vue'
import Sheet from '@/ui/Sheet.vue'
import Toggle from '@/ui/Toggle.vue'
import VirtualList from './VirtualList.vue'
import { allNodes, planRenames, previewRenames, type Rename, type RenameOptions } from './bulk-rename'
import type { FileNode } from './file-tree'

/** `only` limits the scope to these file indexes and the folders they fill completely. */
const { hash, tree, only } = defineProps<{ hash: string; tree: FileNode; only: number[] }>()
const emit = defineEmits<{ close: []; renamed: [] }>()

const KEY = 'qbit-minimal-rename'
const defaults: RenameOptions = { search: '', replace: '', regex: false, matchAll: false, caseSensitive: false, part: 'both', files: true, folders: false, start: 0 }
const saved = () => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') } catch { return {} }
}
const options = reactive<RenameOptions>({ ...defaults, ...saved() })
watch(options, ({ search: _s, replace: _r, ...rest }) => localStorage.setItem(KEY, JSON.stringify(rest)))

const scope = computed(() => {
  const allowed = new Set(only)
  return allNodes(tree).filter((node) => node.files.every((i) => allowed.has(i)))
})
const preview = computed((): { renames: Rename[]; error?: string } => {
  try {
    return { renames: previewRenames(scope.value, { ...options, start: Math.max(0, Math.floor(Number(options.start) || 0)) }) }
  } catch {
    return { renames: [], error: t('detail.invalidRegex') }
  }
})
const changes = computed(() => preview.value.renames.filter((r) => r.name !== r.node.name))
const plan = computed(() => planRenames(tree, changes.value))
const problem = (r: Rename) => {
  if (!r.name.trim()) return t('detail.emptyName')
  return plan.value.conflicts.has(r.node.path) ? t('detail.nameTaken') : ''
}
const problems = computed(() => changes.value.filter(problem).length)

const progress = ref<number | null>(null)
async function run() {
  progress.value = 0
  let failures = 0
  for (const { folder, oldPath, newPath } of plan.value.requests) {
    const params = { hash, oldPath, newPath }
    if (!(await attempt(() => (folder ? post('torrents/renameFolder', params) : post('torrents/renameFile', params))))) failures++
    progress.value++
    // One toast per failure is enough to understand; do not flood the screen.
    if (failures === 3) break
  }
  if (!failures) toast(t('detail.renamedCount', { n: changes.value.length }))
  progress.value = null
  emit('renamed')
}
</script>

<template>
  <Sheet :title="t('detail.bulkRename')" wide @close="progress === null && emit('close')">
    <form id="bulk-rename" class="layout" @submit.prevent="run">
      <fieldset class="col" :disabled="progress !== null">
        <legend class="sr-only">{{ t('detail.bulkRename') }}</legend>
        <Field :label="t('detail.searchFor')" :error="preview.error">
          <input v-model="options.search" class="input mono" autofocus autocapitalize="off" autocomplete="off" spellcheck="false" :aria-invalid="!!preview.error">
        </Field>
        <Field :label="t('detail.replaceWith')" :hint="t('detail.replaceHint')">
          <input v-model="options.replace" class="input mono" autocapitalize="off" autocomplete="off" spellcheck="false">
        </Field>
        <div>
          <Toggle v-model="options.regex" :label="t('detail.useRegex')" />
          <Toggle v-model="options.matchAll" :label="t('detail.matchAll')" />
          <Toggle v-model="options.caseSensitive" :label="t('detail.caseSensitive')" />
          <Toggle v-model="options.files" :label="t('detail.includeFiles')" />
          <Toggle v-model="options.folders" :label="t('detail.includeFolders')" />
        </div>
        <div class="pair">
          <Field :label="t('detail.applyTo')">
            <select v-model="options.part" class="select">
              <option value="both">{{ t('detail.partBoth') }}</option>
              <option value="name">{{ t('detail.partName') }}</option>
              <option value="extension">{{ t('detail.partExtension') }}</option>
            </select>
          </Field>
          <Field :label="t('detail.countFrom')">
            <input v-model.number="options.start" class="input num" type="number" min="0" max="99999999" inputmode="numeric">
          </Field>
        </div>
      </fieldset>
      <section>
        <h3 class="num">{{ t('detail.preview') }} · {{ t('detail.changeCount', { n: changes.length, total: scope.length }) }}</h3>
        <p v-if="!changes.length" class="muted small empty">{{ t(options.search ? 'detail.noChanges' : 'detail.typeToPreview') }}</p>
        <VirtualList v-slot="{ item }" :items="changes" :row-height="60" :item-key="(r) => r.node.path">
          <div class="change">
            <span class="muted small truncate" :title="item.node.path"><s>{{ item.node.name }}</s></span>
            <span class="truncate" :title="item.name">{{ item.name || '–' }}<span v-if="problem(item)" class="small error"> · {{ problem(item) }}</span></span>
          </div>
        </VirtualList>
      </section>
    </form>
    <template #footer>
      <button type="button" class="btn" :disabled="progress !== null" @click="emit('close')">{{ t('common.cancel') }}</button>
      <button form="bulk-rename" class="btn primary num" :disabled="!changes.length || !!problems || progress !== null">
        {{ progress === null ? t('detail.renameCount', { n: changes.length }) : `${progress} / ${plan.requests.length}` }}
      </button>
    </template>
  </Sheet>
</template>

<style scoped>
fieldset { border: 0; padding: 0; min-width: 0; }
.pair { display: grid; grid-template-columns: 1.4fr 1fr; gap: var(--s3); }
section { margin-top: var(--s5); min-width: 0; }
h3 { padding-bottom: var(--s2); border-bottom: 1px solid var(--line); }
.empty { padding: var(--s3) 0; }
.change { display: flex; flex-direction: column; justify-content: center; height: 100%; border-bottom: 1px solid var(--line); }
.error { color: var(--danger); }
@media (min-width: 900px) {
  .layout { display: grid; grid-template-columns: 300px minmax(0, 1fr); gap: var(--s6); }
  section { margin-top: 0; }
  fieldset { position: sticky; top: 0; align-self: start; }
}
</style>
