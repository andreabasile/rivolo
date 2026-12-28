<script setup lang="ts">
import { isValidCategory } from '@/lib/labels'
import { computed, onUnmounted, reactive, ref, useTemplateRef, watch } from 'vue'
import { ChevronRight, CircleAlert, CircleCheck, FilePlus, X } from 'lucide-vue-next'
import { ApiError, get, post } from '@/lib/api'
import { appPrefs } from '@/lib/app-prefs'
import { toast } from '@/lib/feedback'
import { bytes } from '@/lib/format'
import { t } from '@/lib/i18n'
import { refresh, store } from '@/lib/sync'
import Field from '@/ui/Field.vue'
import Sheet from '@/ui/Sheet.vue'
import AddOptions from './AddOptions.vue'
import ContentsSheet from './ContentsSheet.vue'
import { addRequest } from './index'
import { metadataIds, parseFile, resolveSource, type Metadata } from './metadata'
import { addParams, categorySavePath, defaultOptions, defaultPaths, findExisting, parseSource, splitSources, type Source } from './sources'

type Status = 'adding' | 'added' | 'pending' | 'duplicate' | 'failed'
interface ItemState { metadata?: Metadata; priorities?: number[]; status?: Status; message?: string }
interface Item extends Omit<Source, 'kind'> { key: string; kind: Source['kind'] | 'file'; file?: File }

const DEFAULT_CATEGORY = 'add_torrent_default_category' // shared with the stock WebUI
const NEW = '\\new' // a backslash can never be part of a category name

const options = reactive(defaultOptions(appPrefs.value))
const text = ref('')
const files = ref<{ key: string; file: File }[]>([])
/** What the caller told us about a link (AddRequest.links). */
const hints = new Map<string, { downloader?: string; name?: string }>()
const downloaderOf = (key: string) => hints.get(key)?.downloader || options.downloader || undefined
const states = reactive<Record<string, ItemState>>({})
function stateOf(key: string) {
  states[key] ??= {}
  return states[key]! // read back: the reactive proxy, not the raw object
}
const autofocus = !addRequest.value?.urls && !addRequest.value?.files?.length && !addRequest.value?.links?.length

const items = computed<Item[]>(() => [
  ...splitSources(text.value).map((line) => {
    const source: Item = { ...parseSource(line), key: line }
    // A search plugin may use links of its own.
    const hint = hints.get(line)
    if (source.kind === 'invalid' && hint?.downloader) source.kind = 'url'
    if (hint?.name) source.name = hint.name
    return source
  }),
  ...files.value.map(({ key, file }): Item => ({ key, file, text: key, kind: 'file', name: file.name, ids: [] })),
].map((item) => {
  const metadata = states[item.key]?.metadata
  return metadata ? { ...item, name: metadata.info?.name ?? item.name, ids: [...item.ids, ...metadataIds(metadata)] } : item
}))

const errorText = (e: unknown) =>
  !(e instanceof ApiError) ? t('common.networkError') : e.status === 415 ? t('add.notTorrent') : e.message

async function preview(key: string, file: File) {
  try {
    stateOf(key).metadata = await parseFile(file)
  } catch (e) {
    Object.assign(stateOf(key), { status: 'failed', message: errorText(e) })
  }
}
// Also runs when something is dropped or pasted while the sheet is already open.
watch(addRequest, (request) => {
  if (!request) return
  for (const { url, ...hint } of request.links ?? []) for (const line of splitSources(url)) hints.set(line, hint)
  text.value = [text.value, request.urls ?? '', ...(request.links ?? []).map((link) => link.url)].map((x) => x.trim()).filter(Boolean).join('\n')
  if (request.files) addFiles(request.files)
}, { immediate: true })

function addFiles(added: Iterable<File>) {
  for (const file of added) {
    const key = `file:${file.name}:${file.size}:${file.lastModified}`
    if (files.value.some((x) => x.key === key)) continue
    files.value.push({ key, file })
    void preview(key, file)
  }
}
function pick(e: Event) {
  const input = e.target as HTMLInputElement
  addFiles(input.files ?? [])
  input.value = ''
}
function remove(item: Item) {
  if (item.file) files.value = files.value.filter((x) => x.key !== item.key)
  else text.value = splitSources(text.value).filter((line) => line !== item.key).join('\n')
  delete states[item.key]
}

// Category and destination
const choice = ref('')
const categoryNames = computed(() => Object.keys(store.categories).sort((a, b) => a.localeCompare(b)))
const categoryError = computed(() =>
  choice.value === NEW && options.category.trim() && !isValidCategory(options.category.trim()) ? t('add.categoryInvalid') : undefined)
watch(choice, (name) => (options.category = name === NEW ? '' : name))
get<Record<string, unknown>>('clientdata/load', { keys: JSON.stringify([DEFAULT_CATEGORY]) }).then((data) => {
  const name = data[DEFAULT_CATEGORY]
  if (typeof name === 'string' && name in store.categories && !choice.value) choice.value = name
}).catch(() => {})
const makeDefault = ref(false)

const prefs = computed(() => appPrefs.value as Parameters<typeof defaultPaths>[3])
const paths = computed(() => defaultPaths(options.category.trim(), options.auto, store.categories, prefs.value))
const savePath = computed(() => (!options.auto && options.savePath?.trim()) || paths.value.save)
/** In manual mode qBittorrent ignores the category's folder; offer it with one tap. */
const categoryPath = computed(() => (options.category.trim() && !options.auto ? categorySavePath(options.category.trim(), store.categories, prefs.value) : ''))
watch(categoryPath, (_, old) => {
  if (old && options.savePath === old) options.savePath = null
})

const free = ref<number | null>(null)
let freeTimer: ReturnType<typeof setTimeout> | undefined
watch(savePath, (path) => {
  clearTimeout(freeTimer)
  freeTimer = setTimeout(async () => {
    const size = Number(await get<string>('app/getFreeSpaceAtPath', { path }).catch(() => -1))
    if (path === savePath.value) free.value = size >= 0 ? size : null
  }, 250)
}, { immediate: true })

const selectedSize = (state?: ItemState) =>
  state?.metadata?.info?.files.reduce((sum, file, i) => sum + ((state.priorities?.[i] ?? file.priority ?? 1) ? file.length : 0), 0) ?? 0
const needed = computed(() =>
  items.value.reduce((sum, item) => sum + (states[item.key]?.status === 'added' || existing(item) ? 0 : selectedSize(states[item.key])), 0))
const tooBig = computed(() => free.value !== null && needed.value > free.value)
const space = computed(() => {
  if (free.value === null) return ''
  const values = { size: bytes(needed.value), free: bytes(free.value) }
  return tooBig.value ? t('add.noSpace', values) : needed.value ? t('add.needed', values) : t('add.free', { size: values.free })
})

// Rows
const existing = (item: Item) => !!findExisting(item.ids, store.torrents)
function describe(item: Item): string {
  const state = states[item.key]
  if (state?.status === 'failed') return state.message!
  if (state?.status === 'duplicate') return t('add.exists')
  if (state?.status) return t(`add.${state.status}`)
  if (existing(item)) return t('add.exists')
  const info = state?.metadata?.info
  if (!info) return t(`add.${item.kind}`)
  const n = info.files.length
  const selected = state.priorities?.filter((p) => p > 0).length ?? n
  return `${selected < n ? t('add.filesOf', { selected, n }) : t('add.files', { n })} · ${bytes(selectedSize(state))}`
}
const isDone = (item: Item) => ['added', 'pending', 'duplicate'].includes(states[item.key]?.status ?? '')
const canOpen = (item: Item) => item.kind !== 'invalid' && !(item.file && !states[item.key]?.metadata)
const open = ref<Item | null>(null)

// Submit
const list = useTemplateRef('list')
const busy = ref(false)
const tried = ref(false)
const waiting = computed(() => items.value.filter((item) => !isDone(item)))
const finished = computed(() => tried.value && !waiting.value.length && !busy.value)
let mounted = true
onUnmounted(() => {
  mounted = false
  clearTimeout(freeTimer)
})
const close = () => (addRequest.value = null)

async function addOne(item: Item, params: ReturnType<typeof addParams>): Promise<Status> {
  const state = stateOf(item.key)
  if (item.kind === 'invalid') throw new ApiError(400, t('add.invalid'))
  let ids = item.ids
  let urls = item.text
  const downloader = item.kind === 'url' ? downloaderOf(item.key) : undefined
  if (state.priorities && item.file) {
    // File priorities only work through qBittorrent's metadata cache, so refresh it and add by hash.
    const metadata = await parseFile(item.file)
    urls = metadata.infohash_v2 || metadata.infohash_v1!
  } else if (state.priorities) {
    if (!(await resolveSource(item.text, downloader, (m) => !!m.info))) throw new ApiError(409, t('add.noContents'))
  } else if (item.kind === 'url' && !(state.metadata && metadataIds(state.metadata).length)) {
    // Resolving the link first tells us whether it works; a plain add would only answer "pending".
    try {
      const metadata = await resolveSource(item.text, downloader, (m) => metadataIds(m).length > 0)
      if (!metadata) throw new ApiError(504, t('add.noAnswer'))
      state.metadata = metadata
      ids = metadataIds(metadata)
    } catch (e) {
      // Links only a search plugin understands cannot be previewed, but can be added.
      if (!(e instanceof ApiError && e.status === 400 && downloader)) throw e
    }
  }
  const body = new FormData()
  if (item.file && !state.priorities) body.append('torrents', item.file, 'file')
  else body.append('urls', urls)
  if (downloader) body.append('downloader', downloader)
  if (state.priorities) body.append('filePriorities', state.priorities.join(','))
  for (const [key, value] of Object.entries(params)) if (value !== undefined) body.append(key, String(value))
  try {
    const result = await post<{ pending_count: number }>('torrents/add', body)
    return result.pending_count ? 'pending' : 'added'
  } catch (e) {
    if (!(e instanceof ApiError && e.status === 409)) throw e
    await refresh()
    // A valid torrent file is only refused when it is already there.
    if (item.file || findExisting(ids, store.torrents)) return 'duplicate'
    throw new ApiError(409, t('add.refused'))
  }
}

async function submit() {
  if (finished.value) return close()
  if (busy.value || categoryError.value) return
  const batch = waiting.value
  if (!batch.length) return
  busy.value = true
  const params = addParams(options, items.value.length === 1)
  if (makeDefault.value)
    void post('clientdata/store', { data: JSON.stringify({ [DEFAULT_CATEGORY]: options.category.trim() || null }) }).catch(() => {})
  const count = { added: 0, duplicate: 0, failed: 0 }
  // One request each, so every torrent gets its own result.
  for (const item of batch) {
    const state = stateOf(item.key)
    state.status = 'adding'
    try {
      state.status = await addOne(item, params)
      count[state.status === 'duplicate' ? 'duplicate' : 'added']++
    } catch (e) {
      Object.assign(state, { status: 'failed', message: errorText(e) })
      count.failed++
    }
  }
  await refresh()
  tried.value = true
  busy.value = false
  const problems = count.duplicate + count.failed
  // Something may have been dropped in meanwhile.
  if (mounted && (problems || waiting.value.length)) {
    // The options may have scrolled the results away.
    list.value?.scrollIntoView({ block: 'start' })
    return
  }
  const report = [
    count.added && t('add.toastAdded', { n: count.added }),
    count.duplicate && t('add.toastExists', { n: count.duplicate }),
    count.failed && t('add.toastFailed', { n: count.failed }),
  ].filter(Boolean).join(', ')
  const only = batch.length === 1 && count.failed ? batch[0]! : null
  toast(only ? `${only.name}: ${states[only.key]!.message}` : report, { error: count.failed > 0 })
  if (mounted) close()
}
const submitLabel = computed(() =>
  finished.value ? t('add.done')
    : busy.value ? t('add.adding')
      : waiting.value.length && waiting.value.every((item) => states[item.key]?.status === 'failed') ? t('add.retry')
        : t('add.submit', { n: Math.max(1, waiting.value.length) }))
</script>

<template>
  <Sheet :title="t('add.title')" @close="close">
    <form id="add" class="col" autocomplete="off" @submit.prevent="submit" @keydown.enter.meta.prevent="submit" @keydown.enter.ctrl.prevent="submit">
      <div class="col sources">
        <textarea v-model="text" class="textarea links" rows="1" :autofocus :aria-label="t('add.links')" :placeholder="t('add.linksPlaceholder')" autocapitalize="off" autocorrect="off" spellcheck="false" :readonly="busy" />
        <label class="btn block pick" :class="{ off: busy }">
          <FilePlus aria-hidden="true" />{{ t('add.chooseFiles') }}
          <input class="sr-only" type="file" multiple accept=".torrent,application/x-bittorrent" :disabled="busy" @change="pick" />
        </label>
      </div>

      <ul v-if="items.length" ref="list" class="list" aria-live="polite">
        <li v-for="item in items" :key="item.key" class="row item">
          <component
            :is="canOpen(item) ? 'button' : 'div'" class="row grow open" :type="canOpen(item) ? 'button' : undefined"
            @click="canOpen(item) && (open = item)"
          >
            <span class="grow">
              <span class="name break">{{ item.name }}</span>
              <span class="small muted state num" :class="{ failed: states[item.key]?.status === 'failed', ok: states[item.key]?.status === 'added' }">
                <CircleAlert v-if="states[item.key]?.status === 'failed'" aria-hidden="true" />
                <CircleCheck v-else-if="states[item.key]?.status === 'added'" aria-hidden="true" />
                {{ describe(item) }}
              </span>
            </span>
            <ChevronRight v-if="canOpen(item)" class="muted" aria-hidden="true" />
          </component>
          <button type="button" class="icon-btn" :aria-label="t('add.removeItem', { name: item.name })" :disabled="busy" @click="remove(item)"><X /></button>
        </li>
      </ul>

      <div class="col dest">
        <Field :label="t('add.category')">
          <select v-model="choice" class="select">
            <option value="">{{ t('add.noCategory') }}</option>
            <option v-for="name in categoryNames" :key="name" :value="name">{{ name }}</option>
            <option :value="NEW">{{ t('add.newCategory') }}</option>
          </select>
        </Field>
        <Field v-if="choice === NEW" :label="t('add.categoryName')" :hint="t('add.categoryHint')" :error="categoryError">
          <input v-model="options.category" class="input" autocapitalize="off" :aria-invalid="!!categoryError" />
        </Field>
        <p class="small muted">
          <span class="break">{{ t('add.savesTo', { path: savePath }) }}</span>
          <span v-if="space" class="num space" :class="{ failed: tooBig }">{{ space }}</span>
        </p>
        <button v-if="categoryPath && categoryPath !== savePath" type="button" class="use small break" @click="options.savePath = categoryPath">
          {{ t('add.useFolder', { path: categoryPath }) }}
        </button>
      </div>

      <AddOptions v-model:make-default="makeDefault" :options :paths :single="items.length <= 1" />
    </form>
    <template #footer>
      <button form="add" class="btn primary" :disabled="busy || !items.length || !!categoryError">{{ submitLabel }}</button>
    </template>
  </Sheet>
  <ContentsSheet
    v-if="open" :name="open.name" :source="open.file ? undefined : open.text" :downloader="downloaderOf(open.key)"
    :state="stateOf(open.key)" :locked="busy || isDone(open)" @close="open = null"
  />
</template>

<style scoped>
.sources { gap: var(--s2); }
.links { min-height: var(--tap); max-height: 108px; field-sizing: content; resize: none; overflow-wrap: anywhere; }
.pick { cursor: pointer; position: relative; }
.pick:focus-within { outline: 2px solid var(--brand); outline-offset: 2px; }
.pick.off { opacity: 0.45; }
.item { gap: var(--s1); }
.open { min-height: 56px; padding: var(--s2) 0; text-align: left; }
.name { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; font-weight: 550; }
.state { display: flex; align-items: center; gap: var(--s1); }
.state svg { width: 14px; height: 14px; }
.failed { color: var(--danger); }
.ok { color: var(--down); }
.icon-btn { margin-right: -12px; }
.dest { gap: var(--s2); }
.space { display: block; }
.use { align-self: flex-start; min-height: var(--tap); color: var(--brand); font-weight: 550; text-align: left; }
</style>
