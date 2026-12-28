<script setup lang="ts">
import { MAX_KIB } from '@/lib/format'
import { computed, ref } from 'vue'
import { ChevronRight, Plus } from 'lucide-vue-next'
import { get } from '@/lib/api'
import { appPrefs } from '@/lib/app-prefs'
import { t } from '@/lib/i18n'
import { store } from '@/lib/sync'
import Field from '@/ui/Field.vue'
import PathInput from '@/ui/PathInput.vue'
import Toggle from '@/ui/Toggle.vue'
import UnitInput from '@/ui/UnitInput.vue'
import type { AddOptions, defaultPaths } from './sources'

/** Everything beyond "what" and "where": edits the given options in place. */
const { options: o, paths } = defineProps<{ options: AddOptions; paths: ReturnType<typeof defaultPaths>; single: boolean }>()
const makeDefault = defineModel<boolean>('makeDefault', { required: true })

const savePath = computed({
  get: () => (o.auto ? paths.save : (o.savePath ?? paths.save)),
  set: (path) => (o.savePath = path),
})
const incompletePath = computed({
  get: () => (o.auto ? paths.incomplete : (o.incompletePath ?? paths.incomplete)),
  set: (path) => (o.incompletePath = path),
})
const useIncomplete = computed({
  get: () => (o.auto ? !!paths.incomplete : o.useIncomplete),
  set: (on) => (o.useIncomplete = on),
})

const newTag = ref('')
const tags = computed(() => [...new Set([...store.tags, ...o.tags])])
function toggleTag(tag: string) {
  o.tags = o.tags.includes(tag) ? o.tags.filter((x) => x !== tag) : [...o.tags, tag]
}
function addTag() {
  const added = newTag.value.split(',').map((tag) => tag.trim()).filter(Boolean)
  o.tags = [...new Set([...o.tags, ...added])]
  newTag.value = ''
}

const plugins = ref<{ name: string; fullName: string; enabled: boolean }[]>([])
get<typeof plugins.value>('search/plugins').then((list) => (plugins.value = list.filter((x) => x.enabled))).catch(() => {})
</script>

<template>
  <!-- A wrong value in a closed section would block the form without a word. -->
  <details>
    <summary class="row"><ChevronRight aria-hidden="true" />{{ t('add.options') }}</summary>

    <section class="col">
      <h3>{{ t('add.saving') }}</h3>
      <Toggle v-model="o.auto" :label="t('add.auto')" :hint="t('add.autoHint')" />
      <Field :label="t('add.savePath')"><PathInput v-model="savePath" :placeholder="paths.save" :disabled="o.auto" /></Field>
      <Toggle v-model="useIncomplete" :label="t('add.incomplete')" :disabled="o.auto" />
      <Field v-if="useIncomplete" :label="t('add.incompletePath')"><PathInput v-model="incompletePath" :placeholder="paths.incomplete" :disabled="o.auto" /></Field>
      <Field v-if="single" :label="t('add.rename')"><input v-model="o.rename" class="input" autocapitalize="off" /></Field>
      <Field :label="t('add.layout')">
        <select v-model="o.layout" class="select">
          <option v-for="x in ['Original', 'Subfolder', 'NoSubfolder']" :key="x" :value="x">{{ t(`add.${x}`) }}</option>
        </select>
      </Field>
      <Toggle v-model="makeDefault" :label="t('add.defaultCategory')" />
    </section>

    <section class="col">
      <h3>{{ t('add.tags') }}</h3>
      <div v-if="tags.length" class="tags">
        <button v-for="tag in tags" :key="tag" type="button" class="chip" :aria-pressed="o.tags.includes(tag)" @click="toggleTag(tag)">{{ tag }}</button>
      </div>
      <div class="row">
        <input v-model="newTag" class="input grow" autocapitalize="off" :placeholder="t('add.newTag')" :aria-label="t('add.newTag')" @keydown.enter.exact.prevent="addTag" @blur="addTag" />
        <button type="button" class="icon-btn" :aria-label="t('add.addTag')" :disabled="!newTag.trim()" @click="addTag"><Plus /></button>
      </div>
    </section>

    <section class="col">
      <h3>{{ t('add.starting') }}</h3>
      <div>
        <Toggle v-model="o.start" :label="t('add.start')" />
        <Toggle v-model="o.force" :label="t('add.force')" :hint="t('add.forceHint')" :disabled="!o.start" />
        <Toggle v-if="appPrefs.queueing_enabled" v-model="o.top" :label="t('add.top')" />
        <Toggle v-model="o.skipCheck" :label="t('add.skipCheck')" :hint="t('add.skipCheckHint')" />
      </div>
      <Field :label="t('add.stopCondition')">
        <select v-model="o.stopCondition" class="select">
          <option v-for="x in ['None', 'MetadataReceived', 'FilesChecked']" :key="x" :value="x">{{ t(`add.${x}`) }}</option>
        </select>
      </Field>
    </section>

    <section class="col">
      <h3>{{ t('add.downloading') }}</h3>
      <div>
        <Toggle v-model="o.sequential" :label="t('add.sequential')" />
        <Toggle v-model="o.firstLast" :label="t('add.firstLast')" />
      </div>
      <div class="pair">
        <Field :label="t('add.dlLimit')"><UnitInput v-model="o.dlLimit" unit="KiB/s" decimal :max="MAX_KIB" :placeholder="t('common.unlimited')" /></Field>
        <Field :label="t('add.upLimit')"><UnitInput v-model="o.upLimit" unit="KiB/s" decimal :max="MAX_KIB" :placeholder="t('common.unlimited')" /></Field>
      </div>
      <Field v-if="plugins.length" :label="t('add.downloader')">
        <select v-model="o.downloader" class="select">
          <option value="">{{ t('add.downloaderNone') }}</option>
          <option v-for="x in plugins" :key="x.name" :value="x.name">{{ x.fullName }}</option>
        </select>
      </Field>
    </section>

    <section class="col">
      <h3>{{ t('add.sharing') }}</h3>
      <select v-model="o.share" class="select" :aria-label="t('add.sharing')">
        <option value="default">{{ t('add.shareDefault') }}</option>
        <option value="none">{{ t('add.shareNone') }}</option>
        <option value="custom">{{ t('add.shareCustom') }}</option>
      </select>
      <template v-if="o.share === 'custom'">
        <Field :label="t('add.ratio')"><input v-model.number="o.ratio" class="input num" type="number" min="0" step="any" inputmode="decimal" :placeholder="t('common.unlimited')" /></Field>
        <Field :label="t('add.seedingTime')"><input v-model.number="o.seedingTime" class="input num" type="number" min="0" inputmode="numeric" :placeholder="t('common.unlimited')" /></Field>
        <Field :label="t('add.inactiveTime')"><input v-model.number="o.inactiveTime" class="input num" type="number" min="0" inputmode="numeric" :placeholder="t('common.unlimited')" /></Field>
        <Field :label="t('add.shareMode')">
          <select v-model="o.shareMode" class="select">
            <option value="Default">{{ t('add.modeDefault') }}</option>
            <option v-for="x in ['MatchAny', 'MatchAll']" :key="x" :value="x">{{ t(`add.${x}`) }}</option>
          </select>
        </Field>
        <Field :label="t('add.shareAction')">
          <select v-model="o.shareAction" class="select">
            <option value="Default">{{ t('add.actionDefault') }}</option>
            <option v-for="x in ['Stop', 'Remove', 'RemoveWithContent', 'EnableSuperSeeding']" :key="x" :value="x">{{ t(`add.${x}`) }}</option>
          </select>
        </Field>
      </template>
    </section>
  </details>
</template>

<style scoped>
details { border-top: 1px solid var(--line); }
summary { min-height: 48px; font-weight: 550; cursor: pointer; list-style: none; }
summary::-webkit-details-marker { display: none; }
summary svg { margin-left: -2px; color: var(--muted); transition: transform var(--fast); }
details[open] summary svg { transform: rotate(90deg); }
section { padding: var(--s4) 0; border-top: 1px solid var(--line); gap: var(--s3); }
section:last-child { padding-bottom: 0; }
.tags { display: flex; flex-wrap: wrap; gap: var(--s2); }
.pair { display: grid; grid-template-columns: 1fr 1fr; gap: var(--s3); align-items: end; }
</style>
