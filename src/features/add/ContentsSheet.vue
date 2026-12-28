<script setup lang="ts">
import { sleep } from '@/lib/sleep'
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { ChevronRight, Download } from 'lucide-vue-next'
import { ApiError, download, post } from '@/lib/api'
import { attempt } from '@/lib/feedback'
import { bytes, date } from '@/lib/format'
import { t } from '@/lib/i18n'
import Sheet from '@/ui/Sheet.vue'
import { buildTree, commonPriority, fileIndexes, priorities, visibleRows, type FileNode } from './files'
import { type Metadata } from './metadata'

/** What a torrent contains, before adding it. Edits `state` in place. */
const { source, downloader, state, locked } = defineProps<{
  name: string
  /** link or hash to ask qBittorrent about; missing for uploaded files, which are already parsed */
  source?: string
  downloader?: string
  state: { metadata?: Metadata; priorities?: number[] }
  /** the torrent was already handed over: read only */
  locked?: boolean
}>()
const emit = defineEmits<{ close: [] }>()

const error = ref('')
let alive = true
onUnmounted(() => (alive = false))
onMounted(async () => {
  for (let pause = 1000; alive && source && !state.metadata?.info; pause = Math.min(pause * 1.5, 8000)) {
    try {
      const metadata = await post<Metadata>('torrents/fetchMetadata', { source, downloader })
      if (metadata.info || metadata.infohash_v1 || metadata.infohash_v2) state.metadata = metadata
    } catch (e) {
      error.value = e instanceof ApiError ? (e.status === 415 ? t('add.notTorrent') : e.message) : t('common.networkError')
      return
    }
    await sleep(pause)
  }
})

const info = computed(() => state.metadata?.info)
const facts = computed(() => {
  const m = state.metadata
  return [
    [t('add.size'), info.value && `${bytes(info.value.length)} · ${t('add.files', { n: info.value.files.length })}`],
    [t('add.date'), (m?.creation_date ?? 0) > 1 && date(m!.creation_date!)],
    [t('add.comment'), m?.comment],
    ['Info hash v1', m?.infohash_v1],
    ['Info hash v2', m?.infohash_v2],
  ].filter((fact): fact is [string, string] => !!fact[1])
})

const prio = computed(() => state.priorities ?? info.value?.files.map((file) => file.priority ?? priorities.normal) ?? [])
function setPriority(node: FileNode | null, value: number) {
  const next = [...prio.value]
  for (const i of node ? fileIndexes(node) : next.keys()) next[i] = value
  state.priorities = next
}
const tree = computed(() => buildTree(info.value?.files ?? []))
const filter = ref('')
const toggled = ref(new Set<string>())
/** Big torrents start folded. */
const folded = computed(() => (info.value?.files.length ?? 0) > 60)
const folders = (nodes: FileNode[]): string[] => nodes.flatMap((node) => (node.index < 0 ? [node.path, ...folders(node.children)] : []))
const closed = computed(() => new Set(folders(tree.value).filter((path) => (folded.value && tree.value[0]?.path !== path) !== toggled.value.has(path))))
const rows = computed(() => visibleRows(tree.value, closed.value, filter.value).map((node) => {
  const indexes = fileIndexes(node)
  const on = indexes.filter((i) => prio.value[i]).length
  return { node, priority: commonPriority(indexes, prio.value), all: on === indexes.length, some: on > 0 && on < indexes.length }
}))
function toggleFolder(path: string) {
  const next = new Set(toggled.value)
  if (!next.delete(path)) next.add(path)
  toggled.value = next
}
const allOn = computed(() => prio.value.every(Boolean))

const save = () => attempt(() => download('torrents/saveMetadata', { source }, `${info.value!.name}.torrent`))
</script>

<template>
  <Sheet :title="info?.name ?? name" wide @close="emit('close')">
    <div class="col">
      <dl v-if="facts.length" class="small">
        <template v-for="[label, value] in facts" :key="label">
          <dt class="muted">{{ label }}</dt>
          <dd class="break num">{{ value }}</dd>
        </template>
      </dl>

      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <div v-else-if="!info" role="status">
        <p>{{ t('add.metaWaiting') }}</p>
        <p class="muted small">{{ t(source && /^(https?|ftp):/i.test(source) ? 'add.metaLinkHint' : 'add.metaHint') }}</p>
      </div>

      <div v-else>
        <input v-if="info.files.length > 8" v-model="filter" class="input" type="search" :placeholder="t('add.filter')" :aria-label="t('add.filter')" />
        <ul class="list">
          <li v-if="tree.length > 1 && !filter" class="row">
            <label class="row grow">
              <input type="checkbox" :checked="allOn" :indeterminate.prop="!allOn && prio.some(Boolean)" :disabled="locked" @change="setPriority(null, allOn ? priorities.skip : priorities.normal)" />
              <span class="grow">{{ t('add.allFiles') }}</span>
            </label>
          </li>
          <li v-for="{ node, priority, all, some } in rows" :key="node.path" class="row file" :style="{ paddingLeft: `${filter ? 0 : Math.min(node.depth, 6) * 12}px` }">
            <label class="check"><input :id="`file-${node.path}`" type="checkbox" :aria-label="node.name" :checked="all" :indeterminate.prop="some" :disabled="locked" @change="setPriority(node, all ? priorities.skip : priorities.normal)" /></label>
            <button v-if="node.index < 0" type="button" class="row grow name" :aria-expanded="!closed.has(node.path)" @click="toggleFolder(node.path)">
              <ChevronRight class="muted" :class="{ expanded: !closed.has(node.path) }" aria-hidden="true" />
              <span class="grow"><span class="break">{{ node.name }}</span> <span class="muted small num size">{{ bytes(node.size) }}</span></span>
            </button>
            <label v-else class="grow name" :for="`file-${node.path}`" :class="{ muted: !all }">
              <span class="break">{{ filter ? node.path : node.name }}</span> <span class="muted small num size">{{ bytes(node.size) }}</span>
            </label>
            <select class="priority small" :value="priority" :aria-label="t('add.priorityOf', { name: node.name })" :disabled="locked" @change="setPriority(node, Number(($event.target as HTMLSelectElement).value))">
              <option v-if="priority < 0" value="-1" disabled>{{ t('add.mixed') }}</option>
              <option v-for="value in priorities" :key="value" :value="value">{{ t(`add.prio${value}`) }}</option>
            </select>
          </li>
        </ul>
        <p v-if="!rows.length" class="muted">{{ t('add.noMatch') }}</p>
      </div>
    </div>
    <template #footer>
      <button v-if="source && info" type="button" class="btn" @click="save"><Download aria-hidden="true" />{{ t('add.saveTorrent') }}</button>
      <button type="button" class="btn primary" @click="emit('close')">{{ t('add.done') }}</button>
    </template>
  </Sheet>
</template>

<style scoped>
dl { display: grid; grid-template-columns: auto 1fr; gap: var(--s1) var(--s4); }
dd { margin: 0; }
.error { color: var(--danger); }
li { min-height: 48px; padding: 2px 0; content-visibility: auto; contain-intrinsic-height: auto 48px; }
li input[type='checkbox'] { width: 20px; height: 20px; margin: 0; flex: none; accent-color: var(--brand); }
.file { gap: 0; }
li > label { min-height: var(--tap); cursor: pointer; }
.check { display: flex; align-items: center; flex: none; width: var(--tap); }
.name { text-align: left; padding: var(--s1) 0; min-height: var(--tap); align-content: center; }
.size { display: block; }
.name svg { width: 16px; height: 16px; margin-left: -4px; transition: transform var(--fast); }
.name svg.expanded { transform: rotate(90deg); }
.priority { flex: none; field-sizing: content; min-width: var(--tap); max-width: 134px; min-height: var(--tap); margin-left: var(--s2); padding: 0 var(--s1); border: 0; background: transparent; color: var(--muted); text-align-last: right; }
.priority:focus-visible { outline: 2px solid var(--brand); }
</style>
