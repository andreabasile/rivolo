import { computed, markRaw, ref } from 'vue'
import { ApiError, get, post } from '@/lib/api'
import { attempt } from '@/lib/feedback'
import { logAfter, logMark } from './log'
import { emptyFilter, type Filter, type Row, type SearchResult } from './results'

interface JobStatus { id: number; status: 'Running' | 'Stopped'; pattern: string; category: string; plugins: string[]; total: number }
export interface Job {
  id: number; pattern: string; category: string; plugins: string[]
  running: boolean; total: number
  rows: Row[]
  /** results already shown to the user */
  seen: number
  /** stopped by the user from here */
  stopped: boolean
  filter: Filter
  logMark?: number
  /** plugin errors taken from the log */
  error?: string
}

const PAGE = 500

/** Mirror of the searches kept by the server, oldest first. */
export const jobs = ref<Job[]>([])
export const restored = ref(false)
const activeId = ref<number>()
export const activeJob = computed(() => jobs.value.find((j) => j.id === activeId.value) ?? jobs.value.at(-1))

const closed = new Set<number>()
let watching = false
let busy = false
let again = false
let timer: ReturnType<typeof setTimeout> | undefined

function addJob(job: Pick<Job, 'id' | 'pattern' | 'category' | 'plugins' | 'running' | 'total'> & { logMark?: number }) {
  jobs.value.push({ ...job, rows: markRaw([]), seen: job.total, stopped: false, filter: emptyFilter() })
}

function merge(statuses: JobStatus[], before: Set<number>) {
  const alive = new Set(statuses.map((s) => s.id))
  // A search started while the request was in flight is not in the reply yet.
  jobs.value = jobs.value.filter((j) => alive.has(j.id) || !before.has(j.id))
  for (const s of statuses) {
    if (closed.has(s.id)) continue
    const running = s.status === 'Running'
    const job = jobs.value.find((j) => j.id === s.id)
    if (!job) {
      addJob({ ...s, running })
      continue
    }
    if (job.running && !running) void findErrors(job)
    job.running = running
    job.total = s.total
    // The server lost the results, e.g. it restarted and does not store them.
    if (s.total < job.rows.length) job.rows = markRaw([])
  }
}

async function findErrors(job: Job) {
  if (job.logMark === undefined || job.stopped) return
  const entries = await logAfter(job.logMark).catch(() => [])
  job.error = entries.find((e) => e.message.includes(`"${job.pattern}"`))?.message
}

async function loadRows(job: Job) {
  while (watching && job.rows.length < job.total && job === activeJob.value) {
    const { results } = await get<{ results: SearchResult[] }>('search/results', { id: job.id, limit: PAGE, offset: job.rows.length })
    if (!results.length) break
    const offset = job.rows.length
    job.rows = markRaw([...job.rows, ...results.map((r, i) => ({ ...r, id: offset + i }))])
  }
  if (job === activeJob.value) job.seen = Math.max(job.total, job.rows.length)
}

export async function syncJobs(): Promise<void> {
  clearTimeout(timer)
  if (busy) {
    again = true
    return
  }
  busy = true
  let delay = 1000
  let failed = false
  try {
    const before = new Set(jobs.value.map((j) => j.id))
    merge(await get<JobStatus[]>('search/status'), before)
    restored.value = true
    if (activeJob.value) await loadRows(activeJob.value)
  } catch {
    failed = true
    delay = 3000
  } finally {
    busy = false
  }
  if (!watching) return
  if (again) {
    again = false
    return syncJobs()
  }
  if (failed || jobs.value.some((j) => j.running)) timer = setTimeout(syncJobs, delay)
}

export function watchJobs(on: boolean) {
  watching = on
  if (on) void syncJobs()
  else clearTimeout(timer)
}

export function selectJob(id: number) {
  activeId.value = id
  void syncJobs()
}

export async function startJob(pattern: string, category: string, plugins: string) {
  let id = 0
  const ok = await attempt(async () => {
    const mark = await logMark().catch(() => undefined)
    id = (await post<{ id: number }>('search/start', { pattern, category, plugins })).id
    addJob({ id, pattern, category, plugins: plugins.split('|'), running: true, total: 0, logMark: mark })
  })
  if (ok) selectJob(id)
  return ok
}

export async function stopJob(job: Job) {
  job.stopped = true
  if (!(await attempt(() => post('search/stop', { id: job.id })))) job.stopped = false
  void syncJobs()
}

export async function closeJob(job: Job) {
  const ok = await attempt(async () => {
    try {
      await post('search/delete', { id: job.id })
    } catch (e) {
      // 404: already closed from another device
      if (!(e instanceof ApiError && e.status === 404)) throw e
    }
  })
  if (!ok) return
  closed.add(job.id)
  const index = jobs.value.findIndex((j) => j.id === job.id)
  if (activeJob.value?.id === job.id) activeId.value = (jobs.value[index + 1] ?? jobs.value[index - 1])?.id
  jobs.value = jobs.value.filter((j) => j.id !== job.id)
  void syncJobs()
}

/** Same search again, in place of the old one. */
export async function repeatJob(job: Job) {
  if (!(await startJob(job.pattern, job.category, job.plugins.join('|')))) return
  const fresh = activeJob.value
  if (fresh && fresh.id !== job.id) fresh.filter = job.filter
  await closeJob(job)
}
