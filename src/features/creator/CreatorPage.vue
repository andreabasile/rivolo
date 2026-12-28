<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { ChevronRight, Download, FilePlus, Plus, Trash2 } from 'lucide-vue-next'
import { ApiError, download, get, post } from '@/lib/api'
import { ask, attempt, toast } from '@/lib/feedback'
import { bytes, date, percent } from '@/lib/format'
import { t } from '@/lib/i18n'
import Empty from '@/ui/Empty.vue'
import Page from '@/ui/Page.vue'
import Progress from '@/ui/Progress.vue'
import CreateSheet from './CreateSheet.vue'
import { baseName, type Task, type TaskStatus } from './creator'

const tasks = ref<Task[] | null>(null)
const error = ref('')
const creating = ref(false)

let timer: ReturnType<typeof setTimeout> | undefined
let alive = true
async function load() {
  clearTimeout(timer)
  if (!document.hidden) {
    try {
      const list = await get<Task[]>('torrentcreator/status')
      tasks.value = list.sort((a, b) => b.timeAdded - a.timeAdded)
      error.value = ''
    } catch (e) {
      error.value = e instanceof ApiError ? e.message : t('common.networkError')
    }
  }
  clearTimeout(timer)
  const active = tasks.value?.some((task) => task.status === 'Queued' || task.status === 'Running')
  if (alive) timer = setTimeout(load, active ? 1000 : 5000)
}
onMounted(load)
onUnmounted(() => {
  alive = false
  clearTimeout(timer)
})

const finished = computed(() => tasks.value?.filter((task) => task.status === 'Finished' || task.status === 'Failed') ?? [])
const tones: Record<TaskStatus, string> = { Queued: 'queued', Running: 'down', Finished: 'done', Failed: 'danger' }

const facts = (task: Task) => [
  [t('creator.path'), task.sourcePath],
  [t('creator.file'), task.torrentFilePath],
  [t('creator.format'), task.format && (task.format === 'hybrid' ? t('creator.hybrid') : task.format)],
  [t('creator.pieceSize'), task.pieceSize ? bytes(task.pieceSize) : t('creator.auto')],
  [t('creator.private'), t(task.private ? 'creator.yes' : 'creator.no')],
  [t('creator.ignoreDotfiles'), t(task.ignoreDotfiles ? 'creator.yes' : 'creator.no')],
  [t('creator.align'), task.optimizeAlignment === undefined ? '' : t(task.optimizeAlignment ? 'creator.yes' : 'creator.no')],
  [t('creator.trackers'), task.trackers?.filter(Boolean).join('\n')],
  [t('creator.webSeeds'), task.urlSeeds?.filter(Boolean).join('\n')],
  [t('creator.comment'), task.comment],
  [t('creator.source'), task.source],
  [t('creator.added'), date(task.timeAdded)],
  [t('creator.started'), task.timeStarted && date(task.timeStarted)],
  [t('creator.finished'), task.timeFinished && date(task.timeFinished)],
].filter((fact): fact is [string, string] => !!fact[1])

const save = (task: Task) =>
  attempt(() => download('torrentcreator/torrentFile', { taskID: task.taskID }, `${baseName(task.sourcePath)}.torrent`))

async function remove(list: Task[], title: string, text: string) {
  if (!(await ask({ title, text, confirm: t('common.remove'), danger: true }))) return
  await attempt(() => Promise.all(list.map((task) => post('torrentcreator/deleteTask', { taskID: task.taskID }))))
  await load()
}

function created() {
  creating.value = false
  toast(t('creator.created'))
  void load()
}
</script>

<template>
  <Page :title="t('creator.title')" back="/more">
    <template v-if="tasks?.length" #actions>
      <button type="button" class="icon-btn" :aria-label="t('creator.new')" @click="creating = true"><Plus /></button>
    </template>

    <Empty v-if="!tasks && error" :title="t('creator.loadFailed')" :text="error" role="alert">
      <button type="button" class="btn" @click="load">{{ t('common.retry') }}</button>
    </Empty>
    <p v-else-if="!tasks" class="muted" role="status">{{ t('common.loading') }}</p>
    <Empty v-else-if="tasks && !tasks.length" :title="t('creator.empty')" :text="t('creator.emptyText')" :icon="FilePlus">
      <button type="button" class="btn primary" @click="creating = true">{{ t('creator.new') }}</button>
    </Empty>

    <template v-else-if="tasks">
      <ul class="list">
        <li v-for="task in tasks" :key="task.taskID">
          <details>
            <summary>
              <ChevronRight class="muted" aria-hidden="true" />
              <span class="grow">
                <span class="break name">{{ baseName(task.sourcePath) }}</span>
                <span class="small num" :style="{ color: `var(--${tones[task.status]})` }">
                  {{ t(`creator.${task.status}`) }}{{ task.status === 'Running' ? ` ${percent((task.progress ?? 0) / 100)}` : '' }}
                </span>
                <span v-if="task.errorMessage" class="small error break">{{ task.errorMessage }}</span>
                <Progress v-if="task.status === 'Running'" :value="(task.progress ?? 0) / 100" :label="baseName(task.sourcePath)" />
              </span>
            </summary>
            <dl class="small">
              <template v-for="[label, value] in facts(task)" :key="label">
                <dt class="muted">{{ label }}</dt>
                <dd class="break num">{{ value }}</dd>
              </template>
            </dl>
          </details>
          <div class="row tools">
            <button v-if="task.status === 'Finished'" type="button" class="icon-btn" :aria-label="t('creator.download', { name: baseName(task.sourcePath) })" @click="save(task)"><Download /></button>
            <button
              type="button" class="icon-btn" :aria-label="t('creator.remove', { name: baseName(task.sourcePath) })"
              @click="remove([task], t('creator.removeTitle'), t('creator.removeText', { name: baseName(task.sourcePath) }))"
            ><Trash2 /></button>
          </div>
        </li>
      </ul>
      <button
        v-if="finished.length > 1" type="button" class="btn clear"
        @click="remove(finished, t('creator.clearTitle', { n: finished.length }), t('creator.clearText'))"
      >{{ t('creator.clear') }}</button>
    </template>
    <CreateSheet v-if="creating" @close="creating = false" @created="created" />
  </Page>
</template>

<style scoped>
li { position: relative; padding: var(--s2) 0; }
.tools { position: absolute; top: var(--s2); right: -12px; gap: 0; }
summary { display: flex; align-items: flex-start; gap: var(--s2); min-height: var(--tap); padding-right: calc(2 * var(--tap)); cursor: pointer; list-style: none; }
summary::-webkit-details-marker { display: none; }
summary > svg { width: 18px; height: 18px; margin: 2px 0 0 -4px; transition: transform var(--fast); }
details[open] summary > svg { transform: rotate(90deg); }
summary span { display: block; }
.name { font-weight: 550; }
.error { color: var(--danger); }
dl { display: grid; grid-template-columns: minmax(96px, auto) 1fr; gap: var(--s1) var(--s4); padding: var(--s2) 0 var(--s2) 22px; }
dd { margin: 0; white-space: pre-line; }
.clear { margin-top: var(--s4); }
</style>
