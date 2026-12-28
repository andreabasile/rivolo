<script setup lang="ts">
import { computed, reactive, ref, shallowRef, watch } from 'vue'
import { ChevronDown, ChevronRight, Copy, Download, Ellipsis, File, Folder, Link, ListChecks, Pencil, TextCursorInput } from 'lucide-vue-next'
import { downloadUrl, get, post } from '@/lib/api'
import { ask, attempt, copy, toast } from '@/lib/feedback'
import { bytes, percent } from '@/lib/format'
import { t } from '@/lib/i18n'
import { refresh } from '@/lib/sync'
import type { Torrent } from '@/lib/types'
import MenuItem from '@/ui/MenuItem.vue'
import Progress from '@/ui/Progress.vue'
import Sheet from '@/ui/Sheet.vue'
import BulkRename from './BulkRename.vue'
import ListHead from './ListHead.vue'
import LoadState from './LoadState.vue'
import SelectionBar from './SelectionBar.vue'
import VirtualList from './VirtualList.vue'
import { MIXED, buildTree, compareNodes, elide, fileNode, flatten, initiallyExpanded, joinPath, matchesFilter, parentPath, type FileNode, type FileSort, type TorrentFile } from './file-tree'
import { isDesktop } from '@/lib/media'
import { usePoll } from './poll'
import { useSelection } from './selection'

const { torrent } = defineProps<{ torrent: Torrent }>()
const files = shallowRef<TorrentFile[]>([])
const expanded = ref<Set<string> | null>(null)
const filter = ref('')
const sort = ref<{ key: FileSort; desc: boolean }>({ key: 'name', desc: false })
const { selecting, selected, count, toggle, stop } = useSelection<number>()
/** Nodes the action sheet is open for. */
const targets = shallowRef<FileNode[] | null>(null)
/** File indexes the bulk rename is limited to. */
const renaming = ref<number[] | null>(null)

const { loaded, failed, reload } = usePoll(async () => {
  files.value = await get<TorrentFile[]>('torrents/files', { hash: torrent.hash })
  if (!expanded.value && files.value.length) expanded.value = reactive(initiallyExpanded(tree.value))
}, () => 5000)

const tree = computed(() => buildTree(files.value))
const compare = computed(() => compareNodes(sort.value.key, sort.value.desc))
const query = computed(() => filter.value.trim())
/** Only matching files and their folders, so totals and priorities of a folder never touch hidden files. */
const shown = computed(() => (query.value ? buildTree(files.value.filter((f) => matchesFilter(f.name, query.value))) : tree.value))
/** Folders closed by hand while filtering; everything else is open. */
const closed = reactive(new Set<string>())
watch(query, () => closed.clear())
const isOpen = (path: string) => (query.value ? !closed.has(path) : !!expanded.value?.has(path))
const rows = computed(() => flatten(shown.value, isOpen, compare.value))

const priorities = [
  { value: 0, label: 'detail.priority0' }, { value: 1, label: 'detail.priority1' },
  { value: 6, label: 'detail.priority6' }, { value: 7, label: 'detail.priority7' },
]
const priorityLabel = (n: number) => t(n === MIXED ? 'detail.priorityMixed' : `detail.priority${n}`)
const columns = computed(() => [
  { id: 'name' as const, label: t('common.name') },
  { id: 'size' as const, label: t('detail.size'), end: true },
  { id: 'progress' as const, label: t('detail.progress'), end: true },
  { id: 'remaining' as const, label: t('detail.remaining'), end: true },
  { id: 'priority' as const, label: t('detail.priority') },
  { id: 'availability' as const, label: t('detail.availability'), end: true },
])
const availability = (n: number) => (n < 0 ? '–' : percent(n))

function open(node: FileNode) {
  if (selecting.value) toggle(node.files)
  else if (!node.isFolder) targets.value = [node]
  else {
    const set = query.value ? closed : expanded.value!
    if (!set.delete(node.path)) set.add(node.path)
  }
}
const isChecked = (node: FileNode) => node.files.every((i) => selected.has(i))
const isPartial = (node: FileNode) => node.isFolder && !isChecked(node) && node.files.some((i) => selected.has(i))
const selectAll = () => toggle(shown.value.files)
const selectedNodes = () => files.value.filter((f) => selected.has(f.index)).map((f) => fileNode(f, 0))

const targetFiles = computed(() => [...new Set(targets.value?.flatMap((node) => node.files))])
const targetPriority = computed(() => {
  const all = targets.value?.map((node) => node.priority) ?? []
  return all.every((p) => p === all[0]) ? all[0] : MIXED
})
const targetTitle = computed(() => (targets.value?.length === 1 ? targets.value[0]!.name : t('detail.nFiles', { n: targets.value?.length ?? 0 })))
const downloadHint = computed(() => {
  if (targets.value?.some((node) => node.isFolder)) return t('detail.notForFolders')
  return targets.value?.every((node) => node.progress >= 1) ? undefined : t('detail.notCompleteYet')
})

function done() {
  targets.value = null
  stop()
}
async function setPriority(ids: number[], priority: number) {
  if (await attempt(() => post('torrents/filePrio', { hash: torrent.hash, id: ids.join('|'), priority }))) done()
  await Promise.all([reload(), refresh()])
}
async function reloadTree() {
  await reload()
  openTree()
}
/** qBittorrent answers before the rename reaches the file list, so waits (briefly) for the old path to go. */
async function settle(oldPath: string) {
  for (let i = 0; i < 10; i++) {
    await new Promise((resolve) => setTimeout(resolve, 200))
    await reload()
    if (!files.value.some((f) => f.name === oldPath || f.name.startsWith(`${oldPath}/`))) break
  }
  openTree()
}
/** Opens the first folders again when a rename left no known one. */
function openTree() {
  if (![...expanded.value!].some((path) => files.value.some((f) => f.name.startsWith(`${path}/`)))) expanded.value = reactive(initiallyExpanded(tree.value))
}

async function rename(node: FileNode) {
  targets.value = null
  const answer = await ask({
    title: t(node.isFolder ? 'detail.renameFolder' : 'detail.renameFile'), confirm: t('common.rename'),
    input: { label: t('detail.newName'), value: node.name },
  })
  const name = answer?.value.trim()
  if (!name || name === node.name) return
  const params = { hash: torrent.hash, oldPath: node.path, newPath: joinPath(parentPath(node.path), name) }
  const wasOpen = expanded.value?.has(node.path)
  if (!(await attempt(() => (node.isFolder ? post('torrents/renameFolder', params) : post('torrents/renameFile', params)), t('detail.renamed')))) return
  if (wasOpen) expanded.value!.add(params.newPath)
  done()
  await settle(node.path)
}
const links = () => targets.value!.map((node) => downloadUrl('torrents/downloadFile', { hash: torrent.hash, file: node.files[0] }))
/** The browser streams the file itself: it can be larger than memory. */
async function downloadAll() {
  const urls = links()
  const names = targets.value!.map((node) => node.name)
  done()
  if (urls.length > 1) toast(t('detail.downloading', { n: urls.length }))
  for (const [i, href] of urls.entries()) {
    // Browsers drop downloads started too close together.
    if (i) await new Promise((resolve) => setTimeout(resolve, 1000))
    Object.assign(document.createElement('a'), { href, download: names[i] }).click()
  }
}
function copyPaths() {
  const windows = /^[a-z]:/i.test(torrent.save_path)
  void copy(targets.value!.map((node) => {
    const path = `${torrent.save_path.replace(/[\\/]$/, '')}/${node.path}`
    return windows ? path.replaceAll('/', '\\') : path
  }).join('\n'))
  done()
}
function copyLinks() {
  void copy(links().join('\n'))
  done()
}
function startBulkRename(ids: number[]) {
  renaming.value = ids
  targets.value = null
}
async function onRenamed() {
  renaming.value = null
  stop()
  await reloadTree()
}
</script>

<template>
  <LoadState v-if="!loaded" :failed @retry="reload" />
  <p v-else-if="!files.length" class="muted">{{ t(torrent.has_metadata ? 'common.loading' : 'detail.noMetadata') }}</p>
  <div v-else class="files" :class="{ selecting }">
    <div class="row tools">
      <input v-model="filter" type="search" class="input grow" :placeholder="t('detail.filterFiles')" :aria-label="t('detail.filterFiles')" autocapitalize="off" spellcheck="false">
      <button type="button" class="icon-btn" :aria-label="t('detail.bulkRename')" :title="t('detail.bulkRename')" @click="startBulkRename(shown.files)"><TextCursorInput /></button>
      <button type="button" class="icon-btn" :aria-label="t('detail.select')" :title="t('detail.select')" :aria-pressed="selecting" @click="selecting ? stop() : (selecting = true)"><ListChecks /></button>
    </div>
    <ListHead v-model="sort" :columns />
    <p v-if="!rows.length" class="muted none">{{ t('detail.noFileMatches') }}</p>
    <VirtualList v-slot="{ item: node }" :items="rows" :row-height="isDesktop ? 40 : 68" :item-key="(node) => node.path">
      <div class="line" :class="{ ignored: node.priority === 0 }">
        <div class="name" :style="{ paddingLeft: `${isDesktop ? node.depth * 20 : Math.min(node.depth, 4) * 24}px` }">
          <input v-if="selecting" type="checkbox" :checked="isChecked(node)" :indeterminate="isPartial(node)" :aria-label="node.name" @change="toggle(node.files)">
          <button type="button" class="open" :aria-expanded="node.isFolder && !selecting ? isOpen(node.path) : undefined" :title="node.path" @click="open(node)">
            <component :is="node.isFolder ? (isOpen(node.path) ? ChevronDown : ChevronRight) : File" class="kind" aria-hidden="true" />
            <Folder v-if="node.isFolder" class="kind folder" aria-hidden="true" />
            <span class="grow">
              <span class="title">{{ isDesktop ? node.name : elide(node.name, 64) }}</span>
              <span class="meta num muted">
                {{ bytes(node.size) }} · {{ percent(node.progress) }}<template v-if="node.priority !== 1"> · {{ priorityLabel(node.priority) }}</template><template v-if="node.progress < 1 && node.priority !== 0 && node.availability >= 0 && node.availability < 1"> · {{ t('detail.availableShare', { p: percent(node.availability) }) }}</template>
              </span>
            </span>
          </button>
        </div>
        <template v-if="isDesktop">
          <span class="num end">{{ bytes(node.size) }}</span>
          <span class="num end">{{ percent(node.progress) }}</span>
          <span class="num end">{{ bytes(node.remaining) }}</span>
          <select :value="node.priority" :aria-label="`${t('detail.priority')}: ${node.name}`" @change="setPriority(node.files, Number(($event.target as HTMLSelectElement).value))">
            <option v-if="node.priority === MIXED" :value="MIXED" disabled>{{ priorityLabel(MIXED) }}</option>
            <option v-for="p in priorities" :key="p.value" :value="p.value">{{ t(p.label) }}</option>
          </select>
          <span class="num end">{{ availability(node.availability) }}</span>
        </template>
        <button v-if="!selecting" type="button" class="icon-btn" :aria-label="`${t('detail.actions')}: ${node.name}`" @click="targets = [node]"><Ellipsis /></button>
        <Progress v-if="node.progress > 0 && node.progress < 1 && node.priority !== 0" class="file-progress" :value="node.progress" :label="node.name" />
      </div>
    </VirtualList>
  </div>

  <SelectionBar v-if="selecting" :count @all="selectAll" @close="stop" @actions="targets = selectedNodes()" />

  <Sheet v-if="targets" :title="targetTitle" @close="targets = null">
    <p v-if="targets.length === 1" class="muted small break path num"><template v-if="targets[0]!.path.length > 28 || targets[0]!.path !== targetTitle">{{ targets[0]!.path }}<br></template>{{ bytes(targets[0]!.size) }} · {{ percent(targets[0]!.progress) }} · {{ t('detail.availability') }} {{ availability(targets[0]!.availability) }}</p>
    <h3>{{ t('detail.priority') }}<template v-if="targetPriority === MIXED"> · {{ priorityLabel(MIXED) }}</template></h3>
    <MenuItem v-for="p in priorities" :key="p.value" :label="t(p.label)" :checked="targetPriority === p.value" @click="setPriority(targetFiles, p.value)" />
    <h3 class="group">{{ t('detail.actions') }}</h3>
    <MenuItem v-if="targets.length === 1" :icon="Pencil" :label="t('common.rename')" @click="rename(targets[0]!)" />
    <MenuItem v-if="targets.length > 1 || targets[0]!.isFolder" :icon="TextCursorInput" :label="t('detail.bulkRename')" @click="startBulkRename(targetFiles)" />
    <MenuItem :icon="Download" :label="t('detail.downloadFile')" :hint="downloadHint" :disabled="!!downloadHint" @click="downloadAll" />
    <MenuItem :icon="Copy" :label="t('detail.copyPath')" @click="copyPaths" />
    <MenuItem :icon="Link" :label="t('detail.copyLink')" :hint="downloadHint" :disabled="!!downloadHint" @click="copyLinks" />
  </Sheet>
  <BulkRename v-if="renaming" :hash="torrent.hash" :tree :only="renaming" :reload="reloadTree" @close="renaming = null" @renamed="onRenamed" />
</template>

<style scoped>
.files { --cols: minmax(0, 1fr) 84px 84px 90px 140px 100px 36px; }
.files.selecting { padding-bottom: 64px; }
.tools { margin-bottom: var(--s2); }
.line { position: relative; display: flex; align-items: center; height: 100%; border-bottom: 1px solid var(--line); }
.line.ignored { color: var(--muted); }
.name { flex: 1; display: flex; align-items: center; gap: var(--s2); min-width: 0; height: 100%; }
.open { flex: 1; display: flex; align-items: center; gap: var(--s2); min-width: 0; height: 100%; text-align: left; }
.kind { color: var(--muted); }
.kind + .folder { margin-left: -4px; }
.title { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; overflow-wrap: anywhere; font-size: 15px; line-height: 1.25; }
.meta { display: block; font-size: 13px; line-height: 1.4; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.icon-btn { color: var(--muted); margin-right: -12px; }
.tools .icon-btn { margin-right: 0; }
.file-progress { position: absolute; inset: auto 0 -1px; height: 2px; }
.none { padding: var(--s5) 0; }
.path { margin-bottom: var(--s4); }
.group { margin-top: var(--s4); }
input[type='checkbox'] { flex: none; width: 20px; height: 20px; accent-color: var(--brand); }
@media (min-width: 1024px) {
  .tools { max-width: 560px; }
  .line { display: grid; grid-template-columns: var(--cols); gap: var(--s3); }
  .meta { display: none; }
  .title { display: block; font-size: 14px; white-space: nowrap; text-overflow: ellipsis; }
  .icon-btn { margin-right: 0; }
  .kind { width: 16px; height: 16px; }
  .end { text-align: right; }
  .line select { min-height: 30px; width: 100%; background: none; border: 0; margin-left: -4px; }
  .line option { background: var(--bg); color: var(--text); }
  input[type='checkbox'] { width: 16px; height: 16px; }
}
@media (hover: hover) { .line:hover { background: var(--surface); } }
</style>
