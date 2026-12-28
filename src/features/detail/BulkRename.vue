<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { post } from '@/lib/api'
import { attempt, toast } from '@/lib/feedback'
import { t } from '@/lib/i18n'
import Field from '@/ui/Field.vue'
import Sheet from '@/ui/Sheet.vue'
import Toggle from '@/ui/Toggle.vue'
import VirtualList from './VirtualList.vue'
import { allNodes, nodeKey, planRenames, previewRenames, type Rename, type RenameOptions, type RenameRequest } from './bulk-rename'
import type { FileNode } from './file-tree'

/** `only` limits the scope to these file indexes and the folders they fill completely. */
const { hash, tree, only, settle } = defineProps<{ hash: string; tree: FileNode; only: number[]; settle: (oldPath: string) => Promise<void> }>()
const emit = defineEmits<{ close: []; renamed: [oldPath: string] }>()

const KEY = 'qbit-minimal-rename'
const defaults: RenameOptions = { search: '', replace: '', regex: false, matchAll: false, caseSensitive: false, part: 'both', files: true, folders: false, start: 0 }
const saved = () => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') } catch { return {} }
}
const options = reactive<RenameOptions>({ ...defaults, ...saved() })
watch(options, ({ search: _s, replace: _r, ...rest }) => localStorage.setItem(KEY, JSON.stringify(rest)))

/** Items already replaced one by one; they leave the list. */
const finished = reactive(new Set<string>())
const scope = computed(() => {
  const allowed = new Set(only)
  return allNodes(tree).filter((node) => node.files.every((i) => allowed.has(i)) && !finished.has(nodeKey(node)))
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

const next = computed(() => changes.value[0])
const nextPlan = computed(() => planRenames(tree, next.value ? [next.value] : []))

const progress = ref<number | null>(null)
const send = ({ folder, oldPath, newPath }: RenameRequest) => {
  const params = { hash, oldPath, newPath }
  return attempt(() => (folder ? post('torrents/renameFolder', params) : post('torrents/renameFile', params)))
}
/** Renames the first item and moves on; the counter goes up so that the next name differs. */
async function replaceOne() {
  const { node } = next.value!
  progress.value = 0
  if (await send(nextPlan.value.requests[0]!)) {
    finished.add(nodeKey(node))
    options.start = (Number(options.start) || 0) + 1
    await settle(node.path)
  }
  progress.value = null
}
async function replaceAll() {
  progress.value = 0
  let failures = 0
  const { requests } = plan.value
  for (const request of requests) {
    if (!(await send(request))) failures++
    progress.value++
    // One toast per failure is enough to understand; do not flood the screen.
    if (failures === 3) break
  }
  if (!failures) toast(t('detail.renamedCount', { n: changes.value.length }))
  progress.value = null
  emit('renamed', requests[0]!.oldPath)
}
</script>

<template>
  <Sheet :title="t('detail.bulkRename')" wide @close="progress === null && emit('close')">
    <form id="bulk-rename" class="layout" @submit.prevent="replaceAll">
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
            <span class="muted small truncate" :title="item.node.path"><s>{{ item.node.name }}</s><template v-if="item === next"> · {{ t('detail.next') }}</template></span>
            <span class="truncate" :title="item.name">{{ item.name || '–' }}<span v-if="problem(item)" class="small error"> · {{ problem(item) }}</span></span>
          </div>
        </VirtualList>
      </section>
    </form>
    <template #footer>
      <button type="button" class="btn" :disabled="!next || !next.name.trim() || !!nextPlan.conflicts.size || progress !== null" @click="replaceOne">{{ t('detail.replaceOne') }}</button>
      <button form="bulk-rename" class="btn primary num" :disabled="!changes.length || !!problems || progress !== null">
        {{ !progress ? t('detail.replaceAll', { n: changes.length }) : `${progress} / ${plan.requests.length}` }}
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
  .layout { display: grid; grid-template-columns: 330px minmax(0, 1fr); gap: var(--s6); }
  section { margin-top: 0; }
  fieldset { position: sticky; top: 0; align-self: start; }
}
</style>
