<script setup lang="ts">
import { MAX_KIB } from '@/lib/format'
import { computed, nextTick, reactive, ref, useTemplateRef } from 'vue'
import { Plus } from 'lucide-vue-next'
import { onBeforeRouteLeave, onBeforeRouteUpdate } from 'vue-router'
import { ask, attempt, toast } from '@/lib/feedback'
import { date } from '@/lib/format'
import { t } from '@/lib/i18n'
import { store } from '@/lib/sync'
import Field from '@/ui/Field.vue'
import PathInput from '@/ui/PathInput.vue'
import SaveBar from '@/ui/SaveBar.vue'
import Toggle from '@/ui/Toggle.vue'
import UnitInput from '@/ui/UnitInput.vue'
import { nodes } from './feeds'
import { countChanges, isEpisodeFilter, merge, rules, toForm, updateRule, type Rule } from './rules'
import ShareLimit from './ShareLimit.vue'

/** Mounted with the rule name as key. */
const { name, rule } = defineProps<{ name: string; rule: Rule }>()
const before = ref(toForm(rule))
const form = reactive(toForm(rule))
const params = form.torrentParams
const changed = computed(() => countChanges(before.value, form))
const dirty = computed(() => changed.value > 0)
defineExpose({ dirty })

const customPath = ref(params.save_path !== '')
const moreOpen = ref(false)
const formEl = useTemplateRef('formEl')
const tried = ref(false)
const busy = ref(false)

const pathError = computed(() => tried.value && customPath.value && !params.save_path.trim() ? t('rss.required') : '')
// 1970 stands for an unknown date, see nudge().
const lastMatch = computed(() => Math.max(0, Date.parse(rule.lastMatch) / 1000 - 86400) && Date.parse(rule.lastMatch) / 1000)

const feeds = computed(() => {
  const known = nodes.value.flatMap((n) => n.feed ? [{ url: n.feed.url, name: n.name, missing: false }] : [])
  // Feeds that were removed stay in the rule until the user unticks them.
  const gone = before.value.affectedFeeds.filter((url) => !known.some((f) => f.url === url))
  return [...known, ...gone.map((url) => ({ url, name: url, missing: true }))]
})
const categories = computed(() => [...new Set([...Object.keys(store.categories), ...(params.category ? [params.category] : [])])].sort((a, b) => a.localeCompare(b)))
const tags = computed(() => [...new Set([...store.tags, ...before.value.torrentParams.tags, ...params.tags])].filter(Boolean).sort((a, b) => a.localeCompare(b)))

const newTag = ref('')
function toggleTag(tag: string) {
  params.tags = params.tags.includes(tag) ? params.tags.filter((x) => x !== tag) : [...params.tags, tag]
}
function addTags() {
  const added = newTag.value.split(',').map((x) => x.trim()).filter(Boolean)
  params.tags = [...new Set([...params.tags, ...added])]
  newTag.value = ''
}

function toggleCustomPath(on: boolean) {
  customPath.value = on
  if (!on) params.save_path = ''
  // qBittorrent ignores the save path under automatic management.
  params.use_auto_tmm = on ? false : null
}

/** bytes/s in the rule, KiB/s on screen, -1 when empty */
const kib = (key: 'download_limit' | 'upload_limit') => computed<number | ''>({
  get: () => params[key] > 0 ? params[key] / 1024 : '',
  // NaN stays: it marks text that is not a number, which blocks saving.
  set: (value) => { params[key] = Number.isNaN(value) ? NaN : value && value > 0 ? Math.round(value * 1024) : -1 },
})
const downloadLimit = kib('download_limit')
const uploadLimit = kib('upload_limit')

type Options = { value: string | boolean | null; label: string }[]
const global = { value: null, label: t('rss.globalSetting') }
const yesNo: Options = [global, { value: true, label: t('rss.always') }, { value: false, label: t('rss.neverOption') }]
const basic: { key: 'use_auto_tmm' | 'stopped' | 'content_layout'; label: string; options: Options }[] = [
  { key: 'use_auto_tmm', label: t('rss.management'), options: [global, { value: true, label: t('rss.automatic') }, { value: false, label: t('rss.manual') }] },
  { key: 'stopped', label: t('rss.stopped'), options: yesNo },
  { key: 'content_layout', label: t('rss.layout'), options: [global, { value: 'Original', label: t('rss.layoutOriginal') }, { value: 'Subfolder', label: t('rss.layoutSubfolder') }, { value: 'NoSubfolder', label: t('rss.layoutNoSubfolder') }] },
]
const more: { key: 'add_to_top_of_queue' | 'stop_condition' | 'use_download_path'; label: string; options: Options }[] = [
  { key: 'add_to_top_of_queue', label: t('rss.queueTop'), options: yesNo },
  { key: 'stop_condition', label: t('rss.stopCondition'), options: [global, { value: 'None', label: t('rss.stopNone') }, { value: 'MetadataReceived', label: t('rss.stopMetadata') }, { value: 'FilesChecked', label: t('rss.stopChecked') }] },
  { key: 'use_download_path', label: t('rss.incomplete'), options: yesNo },
]
const forced = computed({ get: () => params.operating_mode === 'Forced', set: (on) => { params.operating_mode = on ? 'Forced' : 'AutoManaged' } })

function reset(to: Rule) {
  before.value = toForm(to)
  Object.assign(params, toForm(to).torrentParams)
  Object.assign(form, toForm(to), { torrentParams: params })
  customPath.value = params.save_path !== ''
  tried.value = false
}

async function save() {
  tried.value = true
  if (busy.value || pathError.value) return
  if (!formEl.value!.checkValidity()) {
    // The wrong field may be in the closed part, where the browser cannot show its message.
    moreOpen.value = true
    await nextTick()
    formEl.value!.reportValidity()
    return
  }
  if (newTag.value.trim()) addTags()
  // A cleared number field holds an empty string.
  form.ignoreDays = Math.max(0, Math.round(Number(form.ignoreDays) || 0))
  form.priority = Math.round(Number(form.priority) || 0)
  busy.value = true
  const edited = toForm(form)
  await attempt(async () => {
    if (!await updateRule(name, (current) => merge(current, before.value, edited))) return toast(t('rss.ruleGone'), { error: true })
    reset(rules.value[name]!)
    toast(t('rss.saved'))
  })
  busy.value = false
}

async function mayLeave() {
  // Not when the rule was removed or renamed.
  if (!dirty.value || !(name in rules.value)) return true
  return !!await ask({ title: t('rss.discard'), text: t('rss.discardText'), confirm: t('rss.discardButton'), danger: true })
}
onBeforeRouteLeave(mayLeave)
onBeforeRouteUpdate(mayLeave)
</script>

<template>
  <form ref="formEl" class="editor" novalidate @submit.prevent="save">
    <section>
      <h3>{{ t('rss.whichArticles') }}</h3>
      <Field :label="t('rss.mustContain')"><input v-model="form.mustContain" class="input" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" /></Field>
      <Field :label="t('rss.mustNotContain')" :hint="form.useRegex ? t('rss.regexHint') : t('rss.wildcardHint')"><input v-model="form.mustNotContain" class="input" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" /></Field>
      <Toggle v-model="form.useRegex" :label="t('rss.useRegex')" />
      <Field :label="t('rss.episodeFilter')" :hint="t('rss.episodeHint')" :error="isEpisodeFilter(form.episodeFilter) ? '' : t('rss.episodeInvalid')">
        <input v-model="form.episodeFilter" class="input" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="1x2;8-15;" />
      </Field>
      <Toggle v-model="form.smartFilter" :label="t('rss.smartFilter')" :hint="t('rss.smartHint')" />
      <Field :label="t('rss.ignoreDays')" :hint="`${t('rss.ignoreHint')} ${t('rss.lastMatch', { when: lastMatch ? date(lastMatch) : t('rss.never') })}`">
        <UnitInput v-model="form.ignoreDays" class="short" :unit="t('rss.days')" />
      </Field>
    </section>

    <section>
      <h3>{{ t('rss.fromFeeds') }}</h3>
      <p v-if="!feeds.length" class="muted small">{{ t('rss.noFeedsToPick') }}</p>
      <p v-else-if="!form.affectedFeeds.length" class="muted small">{{ t('rss.noFeedSelected') }}</p>
      <ul class="feeds">
        <li v-for="feed in feeds" :key="feed.url">
          <label class="row check">
            <input v-model="form.affectedFeeds" type="checkbox" :value="feed.url" />
            <span class="grow break">{{ feed.name }}<span v-if="feed.missing" class="muted small missing">{{ t('rss.missingFeed') }}</span></span>
          </label>
        </li>
      </ul>
    </section>

    <section>
      <h3>{{ t('rss.whenAdded') }}</h3>
      <Field :label="t('rss.category')">
        <select v-model="params.category" class="select">
          <option value="">{{ t('rss.noCategory') }}</option>
          <option v-for="category in categories" :key="category" :value="category">{{ category }}</option>
        </select>
      </Field>
      <div class="field" role="group" :aria-label="t('rss.tags')">
        <span class="label">{{ t('rss.tags') }}</span>
        <div v-if="tags.length" class="tags">
          <button v-for="tag in tags" :key="tag" type="button" class="chip" :aria-pressed="params.tags.includes(tag)" @click="toggleTag(tag)">{{ tag }}</button>
        </div>
        <div class="row">
          <input v-model="newTag" class="input" :placeholder="t('rss.newTag')" :aria-label="t('rss.newTag')" autocomplete="off" autocapitalize="off" @keydown.enter.prevent="addTags" />
          <button type="button" class="icon-btn" :aria-label="t('common.add')" :disabled="!newTag.trim()" @click="addTags"><Plus /></button>
        </div>
      </div>
      <Toggle :model-value="customPath" :label="t('rss.customPath')" @update:model-value="toggleCustomPath" />
      <Field v-if="customPath" :label="t('rss.savePath')" :error="pathError"><PathInput v-model="params.save_path" /></Field>
      <Field v-for="item in basic" :key="item.key" :label="item.label" :hint="item.key === 'use_auto_tmm' && customPath && params.use_auto_tmm ? t('rss.autoIgnoresPath') : ''">
        <select v-model="params[item.key]" class="select"><option v-for="o in item.options" :key="String(o.value)" :value="o.value">{{ o.label }}</option></select>
      </Field>
    </section>

    <details :open="moreOpen" @toggle="moreOpen = ($event.target as HTMLDetailsElement).open">
      <summary><h3>{{ t('rss.moreOptions') }}</h3></summary>
      <div class="col">
        <Field v-for="item in more" :key="item.key" :label="item.label">
          <select v-model="params[item.key]" class="select"><option v-for="o in item.options" :key="String(o.value)" :value="o.value">{{ o.label }}</option></select>
        </Field>
        <Field v-if="params.use_download_path !== false" :label="t('rss.incompletePath')"><PathInput v-model="params.download_path" /></Field>
        <Toggle v-model="forced" :label="t('rss.forceStart')" />
        <Toggle v-model="params.seed_mode" :label="t('rss.seedMode')" :hint="t('rss.seedModeHint')" />
        <Field :label="t('rss.downloadLimit')"><UnitInput v-model="downloadLimit" class="short" unit="KiB/s" decimal :max="MAX_KIB" :placeholder="t('common.unlimited')" /></Field>
        <Field :label="t('rss.uploadLimit')"><UnitInput v-model="uploadLimit" class="short" unit="KiB/s" decimal :max="MAX_KIB" :placeholder="t('common.unlimited')" /></Field>
        <ShareLimit v-model="params.ratio_limit" :label="t('rss.ratioLimit')" decimal />
        <ShareLimit v-model="params.seeding_time_limit" :label="t('rss.seedingLimit')" :unit="t('rss.minutes')" />
        <ShareLimit v-model="params.inactive_seeding_time_limit" :label="t('rss.inactiveLimit')" :unit="t('rss.minutes')" />
        <Field :label="t('rss.limitsMode')">
          <select v-model="params.share_limits_mode" class="select">
            <option value="Default">{{ t('rss.globalSetting') }}</option><option value="MatchAny">{{ t('rss.limitsAny') }}</option><option value="MatchAll">{{ t('rss.limitsAll') }}</option>
          </select>
        </Field>
        <Field :label="t('rss.limitAction')">
          <select v-model="params.share_limit_action" class="select">
            <option value="Default">{{ t('rss.globalSetting') }}</option><option value="Stop">{{ t('rss.actionStop') }}</option><option value="Remove">{{ t('rss.actionRemove') }}</option>
            <option value="RemoveWithContent">{{ t('rss.actionRemoveContent') }}</option><option value="EnableSuperSeeding">{{ t('rss.actionSuper') }}</option>
          </select>
        </Field>
        <Field :label="t('rss.priority')" :hint="t('rss.priorityHint')"><input v-model.number="form.priority" class="input num short" type="number" step="1" /></Field>
      </div>
    </details>

    <SaveBar v-if="dirty" class="bar" :count="changed" :busy @discard="reset(rule)" />
  </form>
</template>

<style scoped>
section, details { padding: var(--s5) var(--s4); border-bottom: 1px solid var(--line); }
section { display: flex; flex-direction: column; gap: var(--s4); }
section:first-child { padding-top: var(--s4); }
details { border-bottom: 0; }
details .col { padding-top: var(--s4); }
summary { min-height: var(--tap); display: flex; align-items: center; cursor: pointer; list-style: none; }
summary::-webkit-details-marker { display: none; }
summary::after { content: ''; margin-left: auto; margin-right: 6px; width: 8px; height: 8px; border: solid var(--muted); border-width: 0 1.75px 1.75px 0; rotate: 45deg; transition: rotate var(--fast); }
details[open] summary::after { rotate: 225deg; }
.short { max-width: 160px; }
.feeds { list-style: none; padding: 0; }
.check { min-height: var(--tap); gap: var(--s3); cursor: pointer; padding: var(--s1) 0; }
.check input { flex: none; width: 20px; height: 20px; accent-color: var(--brand); }
.missing { display: block; }
.field { display: flex; flex-direction: column; gap: 6px; }
.label { font-size: 13px; font-weight: 550; }
.tags { display: flex; flex-wrap: wrap; gap: var(--s2); }
.tags .chip { max-width: 100%; overflow: hidden; }
@media (min-width: 1024px) {
  .editor > * { padding-inline: var(--s5); }
  .editor > * > :deep(*) { max-width: 560px; }
  .editor > .bar { padding-inline: var(--s5); }
}
</style>
