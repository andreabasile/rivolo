<script setup lang="ts">
import { computed, useId } from 'vue'
import { CircleHelp } from 'lucide-vue-next'
import { appPrefs } from '@/lib/app-prefs'
import { t } from '@/lib/i18n'
import PathInput from '@/ui/PathInput.vue'
import Toggle from '@/ui/Toggle.vue'
import NumberInput from './controls/NumberInput.vue'
import Picker from './controls/Picker.vue'
import SecretInput from './controls/SecretInput.vue'
import { blockedBy, change, read, validate } from './draft'
import { byKey, type Build, type Entry } from './schema'

/** One preference: label, hint, control and error, following its schema entry. */
const { entry, build } = defineProps<{ entry: Entry; build: Build | null }>()
const id = useId()

const value = computed({ get: () => read(entry.key) ?? '', set: (next) => change(entry.key, next) })
const blocker = computed(() => blockedBy(entry, read, byKey))
const disabled = computed(() => !!blocker.value)
const label = computed(() => t(`settings.${entry.key}`))
const hint = computed(() => {
  if (blocker.value) return t(blocker.value.type === 'toggle' ? 'settings.needsFirst' : 'settings.needsOther', { label: t(`settings.${blocker.value.key}`) })
  return [entry.hint && t(`settings.${entry.key}_hint`), entry.restart && t('settings.restart')].filter(Boolean).join(' ')
})
const error = computed(() => {
  if (disabled.value) return ''
  const problem = validate(entry, value.value)
  return problem ? t(`settings.${problem.message}`, problem.params) : ''
})
const placeholder = computed(() => (entry.empty ? t(`settings.${entry.empty}`) : entry.example))

const options = computed(() => {
  const list = (entry.options ?? []).filter((option) => !option.only || !build || option.only(build))
    .map((option) => ({ value: option.value, text: option.raw ? option.label : t(`settings.${option.label}`) }))
  const current = value.value
  if (list.some((option) => option.value === current)) return list
  // qBittorrent also stores locales such as "C" or "it_IT"; show the translation it falls back to.
  const near = entry.key === 'locale' ? list.find((option) => option.value === String(current).split('_')[0]) ?? list.find((option) => option.value === 'en') : undefined
  return near ? list.map((option) => (option === near ? { ...option, value: current } : option)) : [...list, { value: current, text: String(current) }]
})

const pad = (n: number) => String(n).padStart(2, '0')
const time = computed({
  get: () => `${pad(read(entry.key))}:${pad(read(entry.minutes!))}`,
  set: (text) => {
    const [hours, minutes] = text.split(':').map(Number)
    if (hours === undefined || minutes === undefined) return
    change(entry.key, hours)
    change(entry.minutes!, minutes)
  },
})

function randomPort() {
  // No modulo, to avoid bias.
  let port = 0
  while (port < 1024) port = crypto.getRandomValues(new Uint16Array(1))[0]!
  value.value = port
}

const doc = computed(() => entry.doc && (entry.doc.startsWith('http') ? entry.doc : `https://www.libtorrent.org/reference-Settings.html#${entry.doc}`))
const link = computed(() => entry.link && { label: t(`settings.${entry.link.label}`), href: typeof entry.link.href === 'function' ? entry.link.href(read) : entry.link.href })
const inline = computed(() => entry.type === 'number' || entry.type === 'select' || entry.type === 'time')
const hidden = computed(() => entry.readonly && !appPrefs.value[entry.key])
</script>

<template>
  <div v-if="!hidden" :id="`set-${entry.key}`" class="entry">
    <div class="main grow">
      <Toggle v-if="entry.type === 'toggle'" v-model="value" :label :hint="hint || undefined" :disabled />
      <a v-else-if="entry.type === 'link'" class="link" :href="link!.href">{{ label }}</a>
      <!-- PathInput has two root elements and takes no id, so its label wraps it. -->
      <component :is="entry.type === 'path' ? 'label' : 'div'" v-else class="pair" :class="{ inline, wide: entry.wide }">
        <div v-if="!entry.untitled || hint" class="text">
          <component :is="entry.type === 'path' ? 'span' : 'label'" v-if="!entry.untitled" :for="entry.type === 'path' ? undefined : id" class="label" :class="{ dim: disabled }">{{ label }}</component>
          <span v-if="hint" :id="`${id}-hint`" class="muted small hint">{{ hint }}</span>
        </div>
        <div class="control" :aria-describedby="error ? `${id}-error` : hint ? `${id}-hint` : undefined">
          <Picker v-if="entry.type === 'select'" :id v-model="value" :disabled>
            <option v-for="option in options" :key="String(option.value)" :value="option.value">{{ option.text }}</option>
          </Picker>
          <template v-else-if="entry.type === 'number'">
            <button v-if="entry.random" type="button" class="btn" :disabled @click="randomPort">{{ t('settings.random') }}</button>
            <NumberInput :id v-model="value" class="field" :scale="entry.scale" :special="entry.special" :decimal="entry.decimal" :unit="entry.unit" :placeholder :disabled :invalid="!!error" />
          </template>
          <input v-else-if="entry.type === 'time'" :id v-model="time" class="input num" type="time" required :disabled />
          <PathInput v-else-if="entry.type === 'path'" v-model="value" :mode="entry.files ? 'all' : 'dirs'" :placeholder :disabled />
          <SecretInput v-else-if="entry.type === 'secret'" :id v-model="value" :placeholder :disabled :invalid="!!error" />
          <textarea v-else-if="entry.type === 'lines'" :id v-model="value" class="textarea mono" rows="4" autocapitalize="off" spellcheck="false" :placeholder :disabled :readonly="entry.readonly" />
          <input v-else-if="entry.type === 'text'" :id v-model="value" class="input" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" :placeholder :disabled :aria-invalid="!!error || undefined" />
          <component :is="entry.component" v-else :id :entry :disabled />
        </div>
      </component>
      <p v-if="error" :id="`${id}-error`" class="error small" role="alert">{{ error }}</p>
      <a v-if="link && entry.type !== 'link' && !disabled" class="more small" :href="link.href" target="_blank" rel="noreferrer">{{ link.label }}</a>
    </div>
    <a v-if="doc" class="doc" :href="doc" target="_blank" rel="noreferrer" :aria-label="t('settings.docs', { label })"><CircleHelp /></a>
  </div>
</template>

<style scoped>
.entry { display: flex; align-items: flex-start; gap: var(--s2); padding: var(--s1) 0; scroll-margin: 120px; }
.main { padding: var(--s1) 0; }
.pair { display: flex; flex-direction: column; gap: 6px; }
.text { padding-top: 6px; }
.text:not(:has(.label)) { padding: 0; }
.label { display: block; }
.dim { opacity: 0.45; }
.hint { display: block; }
.control { display: flex; flex-direction: column; min-width: 0; }
.inline { flex-direction: row; align-items: center; gap: var(--s4); }
.inline .text { flex: 1; min-width: 0; padding: 0; }
.inline .control { flex-direction: row; gap: var(--s2); flex: none; width: 148px; }
.inline .control:has(.btn) { width: auto; }
.inline .field { width: 148px; }
.inline.wide { flex-direction: column; align-items: stretch; gap: 6px; }
.inline.wide .text { padding-top: 6px; }
.text:not(:has(.label)) { padding: 0; }
.inline.wide .control { width: 100%; }
textarea:disabled, input:disabled { opacity: 0.45; }
.textarea { line-height: 1.5; font-size: 16px; }
.error { color: var(--danger); margin-top: var(--s1); }
.inline ~ .error { text-align: right; }
.link { display: flex; align-items: center; min-height: var(--tap); }
.link, .more { text-decoration: none; }
.link:hover, .more:hover { text-decoration: underline; }
.more { display: inline-flex; align-items: center; min-height: 32px; }
.doc { display: grid; place-items: center; flex: none; width: 36px; height: calc(var(--tap) + 8px); margin-right: -8px; color: var(--muted); }
.doc svg { width: 18px; height: 18px; }
@media (hover: hover) { .doc:hover { color: var(--text); } }
@media (max-width: 1023px) {
  .inline:has(.btn) { flex-direction: column; align-items: stretch; gap: 6px; }
  .inline:has(.btn) .text { padding-top: 6px; }
  .inline:has(.btn) .field { flex: 1; }
}
@media (min-width: 1024px) {
  .textarea { font-size: 13px; }
  .inline .control, .inline .field { width: 180px; }
  .inline.wide { flex-direction: row; align-items: center; gap: var(--s4); }
  .inline.wide .text { padding: 0; }
  .inline.wide .control { width: 280px; }
}
</style>
