<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { onBeforeRouteLeave, useRouter } from 'vue-router'
import { ChevronRight, Search, SearchX, Unplug, X } from 'lucide-vue-next'
import { get } from '@/lib/api'
import { appPrefs, loadAppPrefs } from '@/lib/app-prefs'
import { ask, toast } from '@/lib/feedback'
import { t } from '@/lib/i18n'
import Empty from '@/ui/Empty.vue'
import Page from '@/ui/Page.vue'
import Sheet from '@/ui/Sheet.vue'
import SettingRow from './SettingRow.vue'
import { blockedBy, discard, draft, isAvailable, matches, problems, read, risks } from './draft'
import { payload, save, type Outcome } from './save'
import { byKey, entries, sections, type Build, type Entry, type Section } from './schema'

const props = defineProps<{ section?: string }>()
const router = useRouter()

const build = ref<Build | null>(null)
const state = ref<'loading' | 'ready' | 'failed'>('loading')
async function load() {
  state.value = 'loading'
  // Without the version nothing is hidden, so its failure is harmless.
  const info = get<Build>('app/buildInfo').then((data) => (build.value = data)).catch(() => {})
  try {
    await loadAppPrefs()
    await info
    state.value = 'ready'
  } catch {
    state.value = 'failed'
  }
}

const media = matchMedia('(min-width: 1024px)')
const desktop = ref(media.matches)
const onMedia = () => (desktop.value = media.matches)
const onUnload = (e: BeforeUnloadEvent) => { if (dirty.value) e.preventDefault() }
onMounted(() => {
  void load()
  media.addEventListener('change', onMedia)
  addEventListener('beforeunload', onUnload)
})
onBeforeUnmount(() => {
  media.removeEventListener('change', onMedia)
  removeEventListener('beforeunload', onUnload)
})

const current = computed(() => sections.find((section) => section.id === props.section) ?? (desktop.value ? sections[0] : undefined))
const available = (entry: Entry) => isAvailable(entry, appPrefs.value, build.value)
const shown = (entry: Entry) => available(entry) && !blockedBy(entry, read, byKey)
const groups = computed(() => (current.value?.groups ?? [])
  .map((group) => ({ ...group, entries: group.entries.filter(shown) }))
  .filter((group) => group.entries.length))

const query = ref('')
const found = computed(() => sections
  .map((section) => ({
    section,
    entries: section.groups.flatMap((group) => group.entries.filter((entry) => available(entry)
      && matches(query.value, [t(`settings.${entry.key}`), entry.hint ? t(`settings.${entry.key}_hint`) : '', t(`settings.${group.title}`), entry.key]))),
  }))
  .filter((result) => result.entries.length))
watch(() => props.section, () => (query.value = ''))
const searching = computed(() => query.value.trim() !== '' && (desktop.value || !props.section))

const count = computed(() => entries.filter((entry) => entry.key in draft || (entry.minutes && entry.minutes in draft)).length)
const dirty = computed(() => Object.keys(draft).length > 0)
const wrong = computed(() => problems(entries.filter(available), draft, read, byKey))
const failure = ref('')
const bar = useTemplateRef('bar')
/** Lifts toasts above the save bar. */
watch([bar, () => failure.value], ([el]) => {
  const root = document.documentElement.style
  if (el) root.setProperty('--toast-offset', `${el.offsetHeight}px`)
  else root.removeProperty('--toast-offset')
}, { flush: 'post' })
onBeforeUnmount(() => document.documentElement.style.removeProperty('--toast-offset'))
const saving = ref(false)
watch(draft, () => (failure.value = ''))
const outcome = ref<Extract<Outcome, { kind: 'adjusted' | 'moved' | 'locked' }> | null>(null)

const sectionOf = (key: string): Section => sections.find((section) => section.groups.some((group) => group.entries.some((entry) => entry.key === key)))!
async function reveal(key: string) {
  query.value = ''
  outcome.value = null
  const id = sectionOf(key).id
  if (current.value?.id !== id) await router.push(`/settings/${id}`)
  await nextTick()
  const row = document.getElementById(`set-${key}`)
  row?.scrollIntoView({ block: 'center' })
  row?.querySelector<HTMLElement>('input, select, textarea')?.focus({ preventScroll: true })
}

async function submit() {
  if (wrong.value.length) return reveal(wrong.value[0]!.key)
  const sent = payload()
  const warnings = risks(sent, appPrefs.value)
  if (warnings.length && !(await ask({
    title: t('settings.riskTitle'), text: warnings.map((risk) => t(`settings.${risk.message}`, risk.params)).join(' '),
    confirm: t('settings.riskConfirm'), danger: true,
  }))) return
  saving.value = true
  const result = await save(sent)
  saving.value = false
  if (result.kind === 'saved') toast(t('settings.saved'))
  else if (result.kind === 'failed') {
    if (dirty.value) failure.value = result.message
    else toast(result.message, { error: true })
  }
  else outcome.value = result
}

function describe(key: string) {
  const entry = byKey[key]!
  const value = appPrefs.value[key]
  if (value === '' || value === entry.special) return t(`settings.${value === '' ? 'emptyValue' : entry.empty}`)
  if (typeof value === 'boolean' && !entry.options) return t(value ? 'settings.on' : 'settings.off')
  if (typeof value === 'number' && !entry.options) return [Number((value / (entry.scale ?? 1)).toFixed(2)), entry.unit].filter((part) => part !== undefined).join(' ')
  if (typeof value === 'object') return Object.keys(value).join(', ') || t('settings.emptyValue')
  const option = entry.options?.find((option) => option.value === value)
  return option && !option.raw ? t(`settings.${option.label}`) : String(value)
}

// Moving between sections stays on this route, so it does not ask.
onBeforeRouteLeave(async () => {
  if (!dirty.value) return true
  const leave = await ask({ title: t('settings.leaveTitle'), text: t('settings.leaveText'), confirm: t('settings.discard'), danger: true })
  if (leave) discard()
  return !!leave
})
</script>

<template>
  <Page :title="!desktop && current ? t(`settings.sec_${current.id}`) : t('settings.title')" :back="!desktop && current ? '/settings' : '/more'">
    <div class="layout">
      <aside v-if="desktop || !current">
        <div class="search">
          <Search aria-hidden="true" />
          <input v-model="query" type="search" class="input" :placeholder="t('settings.searchPlaceholder')" :aria-label="t('settings.searchPlaceholder')" @keydown.esc="query = ''" />
          <button v-if="query" type="button" class="icon-btn" :aria-label="t('settings.clearSearch')" @click="query = ''"><X /></button>
        </div>
        <nav v-if="desktop || !searching" :aria-label="t('settings.title')">
          <RouterLink v-for="section in sections" :key="section.id" :to="`/settings/${section.id}`" :replace="desktop" :aria-current="desktop && !searching && section === current ? 'page' : undefined" @click="query = ''">
            <component :is="section.icon" aria-hidden="true" />
            <span class="grow">{{ t(`settings.sec_${section.id}`) }}<span v-if="!desktop" class="muted small hint">{{ t(`settings.sec_${section.id}_hint`) }}</span></span>
            <ChevronRight v-if="!desktop" class="muted" aria-hidden="true" />
          </RouterLink>
        </nav>
      </aside>

      <div v-if="current || searching" class="body">
        <p v-if="state === 'loading'" class="muted" role="status">{{ t('common.loading') }}</p>
        <Empty v-else-if="state === 'failed'" :icon="Unplug" :title="t('settings.loadFailed')" :text="t('common.networkError')">
          <button type="button" class="btn" @click="load">{{ t('common.retry') }}</button>
        </Empty>
        <template v-else-if="searching">
          <Empty v-if="!found.length" :icon="SearchX" :title="t('settings.noResults')" :text="t('settings.noResultsText')" />
          <section v-for="result in found" :key="result.section.id">
            <header class="row"><h2>{{ t(`settings.sec_${result.section.id}`) }}</h2></header>
            <div class="list"><SettingRow v-for="entry in result.entries" :key="entry.key" :entry :build /></div>
          </section>
        </template>
        <template v-else>
          <h2 v-if="desktop" class="title">{{ t(`settings.sec_${current!.id}`) }}</h2>
          <section v-for="group in groups" :key="group.title">
            <header class="row">
              <h3 class="grow">{{ t(`settings.${group.title}`) }}</h3>
              <a v-if="group.link" class="small" :href="String(group.link.href)" target="_blank" rel="noreferrer">{{ t(`settings.${group.link.label}`) }}</a>
            </header>
            <div class="list"><SettingRow v-for="entry in group.entries" :key="entry.key" :entry :build /></div>
          </section>
        </template>
      </div>
    </div>

    <div v-if="dirty" ref="bar" class="bar">
      <p v-if="failure" class="failure small break" role="alert">{{ failure }}</p>
      <div class="row">
        <button v-if="wrong.length" type="button" class="status grow failure" @click="reveal(wrong[0]!.key)">{{ t('settings.fixErrors', { n: wrong.length }) }}</button>
        <span v-else class="status grow muted" role="status">{{ t('settings.unsaved', { n: count }) }}</span>
        <button type="button" class="btn" :disabled="saving" @click="discard()">{{ t('settings.discard') }}</button>
        <button type="button" class="btn primary" :disabled="saving" @click="submit">{{ t(saving ? 'settings.saving' : 'common.save') }}</button>
      </div>
    </div>

    <Sheet v-if="outcome" :title="t(`settings.${outcome.kind}Title`)" @close="outcome = null">
      <p class="muted">{{ t(`settings.${outcome.kind}Text`) }}</p>
      <ul v-if="outcome.kind === 'adjusted'" class="list">
        <li v-for="key in outcome.keys" :key="key">
          <button type="button" class="adjusted" @click="reveal(key)">{{ t(`settings.${key}`) }}<span class="muted small hint break">{{ t('settings.kept', { value: describe(key) }) }}</span></button>
        </li>
      </ul>
      <p v-else-if="outcome.kind === 'moved'" class="mono break address">{{ outcome.url }}</p>
      <template #footer>
        <a v-if="outcome.kind === 'moved'" class="btn primary" :href="outcome.url">{{ t('settings.openNew') }}</a>
        <button v-else type="button" class="btn" @click="outcome = null">{{ t('common.close') }}</button>
      </template>
    </Sheet>
  </Page>
</template>

<style scoped>
.search { position: relative; margin-bottom: var(--s3); }
.search > svg { position: absolute; left: var(--s3); top: 50%; transform: translateY(-50%); color: var(--muted); pointer-events: none; }
.search .input { padding-inline: 40px var(--tap); appearance: none; }
.search .input::-webkit-search-cancel-button { display: none; }
.search .icon-btn { position: absolute; right: 0; top: 0; color: var(--muted); }
nav a { display: flex; align-items: center; gap: var(--s4); min-height: 60px; padding: var(--s2) 0; color: inherit; text-decoration: none; border-bottom: 1px solid var(--line); }
nav a:last-child { border-bottom: 0; }
nav a > svg:first-child { color: var(--muted); }
.hint { display: block; }

.body section { margin-bottom: var(--s6); }
.body header { min-height: 32px; }
.body header a { text-decoration: none; }
.title { margin-bottom: var(--s4); }

.bar { position: sticky; z-index: 6; bottom: calc(var(--nav-h) + env(safe-area-inset-bottom)); margin: 0 calc(-1 * var(--s4)) calc(-1 * var(--s6)); padding: var(--s2) var(--s4); background: var(--bg); border-top: 1px solid var(--line); }
.status { font-size: 13px; text-align: left; min-height: var(--tap); display: flex; align-items: center; }
.failure { color: var(--danger); }
p.failure { padding: var(--s1) 0 var(--s2); }
.adjusted { width: 100%; min-height: 56px; padding: var(--s2) 0; text-align: left; }
.address { margin-top: var(--s4); }

@media (min-width: 1024px) {
  .layout { display: grid; grid-template-columns: 220px minmax(0, 640px); gap: 56px; align-items: start; }
  aside { position: sticky; top: 64px; }
  .search .input { padding-left: 38px; }
  nav a { min-height: 38px; margin: 0 0 2px; padding: 0 var(--s3); gap: var(--s3); border: 0; border-radius: var(--radius); font-weight: 500; }
  nav a > svg { width: 18px; height: 18px; }
  nav a[aria-current] { background: var(--brand-soft); color: var(--brand); }
  nav a[aria-current] > svg { color: inherit; }
  .bar { bottom: 0; margin: 0 0 calc(-1 * var(--s6)) 276px; max-width: 640px; padding: var(--s3) 0; }
}
@media (hover: hover) and (min-width: 1024px) { nav a:not([aria-current]):hover { background: var(--surface); } }
</style>
