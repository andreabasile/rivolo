<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { ApiError, get, post } from '@/lib/api'
import { toast } from '@/lib/feedback'
import { t } from '@/lib/i18n'
import Field from '@/ui/Field.vue'
import Sheet from '@/ui/Sheet.vue'
import Toggle from '@/ui/Toggle.vue'
import VirtualList from './VirtualList.vue'
import { allNodes, nodeKey, planRenames, previewRenames, type Rename, type RenameOptions, type RenameRequest } from './bulk-rename'
import type { FileNode, TorrentFile } from './file-tree'
import { runRenames, type RenameFailure } from './rename-run'

/** `only` limits the scope to these file indexes and the folders they fill completely. */
const { hash, tree, only, reload } = defineProps<{ hash: string; tree: FileNode; only: number[]; reload: () => Promise<void> }>()
const emit = defineEmits<{ close: []; renamed: [] }>()

const KEY = 'rivolo-rename'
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
  const conflict = plan.value.conflicts.get(r.node.path)
  if (conflict) return t(conflict === 'cycle' ? 'detail.nameCycle' : 'detail.nameTaken')
  return r === next.value && nextPlan.value.conflicts.size ? t('detail.nameTakenNow') : ''
}
const blocked = computed(() => !!plan.value.conflicts.size || changes.value.some((r) => !r.name.trim()))

const next = computed(() => changes.value[0])
const nextPlan = computed(() => planRenames(tree, next.value ? [next.value] : []))

/** null when idle */
const progress = ref<{ done: number; total: number } | null>(null)
/** Shown instead of the form after a partial failure. */
const outcome = ref<{ renamed: RenameRequest[]; failed: RenameFailure[] } | null>(null)

async function execute(steps: RenameRequest[][]) {
  const total = steps.reduce((n, step) => n + step.length, 0)
  progress.value = { done: 0, total }
  const result = await runRenames(steps, {
    async send({ folder, oldPath, newPath }) {
      const params = { hash, oldPath, newPath }
      try {
        await (folder ? post('torrents/renameFolder', params) : post('torrents/renameFile', params))
        return ''
      } catch (e) {
        return e instanceof ApiError ? e.message : t('common.networkError')
      }
    },
    async paths(files) {
      // A long list of indexes would not fit in a URL.
      if (files.length <= 200) return (await get<TorrentFile[]>('torrents/files', { hash, indexes: files.join('|') })).map((f) => f.name)
      const all = await get<TorrentFile[]>('torrents/files', { hash })
      return files.map((index) => all[index]!.name)
    },
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  }, (done) => (progress.value = { done, total }))
  progress.value = null
  if (result.failed.length) outcome.value = result
  return !result.failed.length
}
/** Renames the first item and moves on; the counter goes up so that the next name differs. */
async function replaceOne() {
  const { node } = next.value!
  if (!(await execute(nextPlan.value.steps))) return
  finished.add(nodeKey(node))
  options.start = (Number(options.start) || 0) + 1
  await reload()
}
async function replaceAll() {
  const n = changes.value.length
  if (!(await execute(plan.value.steps))) return
  toast(t('detail.renamedCount', { n }))
  emit('renamed')
}
function close() {
  if (outcome.value) emit('renamed')
  else if (!progress.value) emit('close')
}
</script>

<template>
  <Sheet :title="t('detail.bulkRename')" wide @close="close">
    <div v-if="outcome" class="outcome" role="alert">
      <p>{{ t('detail.renameStopped', { done: outcome.renamed.length, total: outcome.renamed.length + outcome.failed.length }) }}</p>
      <template v-for="group in [{ title: t('detail.notRenamed'), items: outcome.failed }, { title: t('detail.renamedList'), items: outcome.renamed }]" :key="group.title">
        <template v-if="group.items.length">
          <h3>{{ group.title }} · {{ group.items.length }}</h3>
          <VirtualList v-slot="{ item }" :items="group.items as RenameFailure[]" :row-height="60" :item-key="(r) => r.oldPath">
            <div class="change">
              <span class="truncate" :title="item.oldPath">{{ item.oldPath }}</span>
              <span class="small muted truncate" :title="item.newPath">→ {{ item.newPath }}<span v-if="item.reason" class="error"> · {{ item.reason }}</span></span>
            </div>
          </VirtualList>
        </template>
      </template>
    </div>
    <form v-else id="bulk-rename" class="layout" @submit.prevent="replaceAll">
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
      <button v-if="outcome" type="button" class="btn primary" @click="close">{{ t('common.close') }}</button>
      <template v-else>
      <button type="button" class="btn" :disabled="!next || !next.name.trim() || !!nextPlan.conflicts.size || progress !== null" @click="replaceOne">{{ t('detail.replaceOne') }}</button>
      <button form="bulk-rename" class="btn primary num" :disabled="!changes.length || blocked || progress !== null">
        {{ !progress ? t('detail.replaceAll', { n: changes.length }) : `${progress.done} / ${progress.total}` }}
      </button>
      </template>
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
.outcome h3 { margin-top: var(--s5); }
.error { color: var(--danger); }
@media (min-width: 900px) {
  .layout { display: grid; grid-template-columns: 330px minmax(0, 1fr); gap: var(--s6); }
  section { margin-top: 0; }
  fieldset { position: sticky; top: 0; align-self: start; }
}
</style>
