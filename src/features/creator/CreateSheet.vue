<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ChevronRight } from 'lucide-vue-next'
import { get, post } from '@/lib/api'
import { appPrefs } from '@/lib/app-prefs'
import { attempt } from '@/lib/feedback'
import { bytes } from '@/lib/format'
import { t } from '@/lib/i18n'
import Field from '@/ui/Field.vue'
import PathInput from '@/ui/PathInput.vue'
import Sheet from '@/ui/Sheet.vue'
import Toggle from '@/ui/Toggle.vue'
import { defaultForm, restoreForm, taskParams } from './creator'

const emit = defineEmits<{ close: []; created: [] }>()
const form = reactive({ ...defaultForm })
const destination = ref('')
const libtorrent2 = ref(true)
const busy = ref(false)
const ready = ref(false)
/** 16 KiB to 128 MiB, as in the stock WebUI. */
const pieceSizes = Array.from({ length: 14 }, (_, i) => 1024 << (i + 4))

onMounted(async () => {
  const [saved, build] = await Promise.all([
    get<Record<string, unknown>>('clientdata/load', { keys: '["torrent_creator"]' }).catch(() => ({}) as Record<string, unknown>),
    get<{ libtorrent: string }>('app/buildInfo').catch(() => null),
  ])
  Object.assign(form, restoreForm(saved.torrent_creator))
  // A trailing slash makes the field suggest what is inside the download folder.
  form.sourcePath ||= `${String(appPrefs.value.save_path ?? '').replace(/\/$/, '')}/`
  if (build) libtorrent2.value = parseInt(build.libtorrent) >= 2
  ready.value = true
})

async function submit() {
  if (busy.value) return
  busy.value = true
  const ok = await attempt(() => post('torrentcreator/addTask', taskParams(form, destination.value, libtorrent2.value)))
  busy.value = false
  if (!ok) return
  void post('clientdata/store', { data: JSON.stringify({ torrent_creator: form }) }).catch(() => {})
  emit('created')
}
</script>

<template>
  <Sheet :title="t('creator.new')" @close="emit('close')">
    <form v-if="ready" id="create" class="col" autocomplete="off" @submit.prevent="submit">
      <Field :label="t('creator.sourcePath')" :hint="t('creator.sourcePathHint')"><PathInput v-model="form.sourcePath" mode="all" /></Field>
      <Field :label="t('creator.trackers')" :hint="t('creator.trackersHint')">
        <textarea v-model="form.trackerURLs" class="textarea urls" rows="2" autocapitalize="off" autocorrect="off" spellcheck="false" />
      </Field>
      <div>
        <Toggle v-model="form.startSeeding" :label="t('creator.startSeeding')" />
        <Toggle v-model="form.privateTorrent" :label="t('creator.private')" :hint="t('creator.privateHint')" />
      </div>
      <details>
        <summary class="row"><ChevronRight aria-hidden="true" />{{ t('creator.options') }}</summary>
        <div class="col">
          <Field v-if="libtorrent2" :label="t('creator.format')">
            <select v-model="form.torrentFormat" class="select">
              <option value="hybrid">{{ t('creator.hybrid') }}</option>
              <option value="v1">v1</option>
              <option value="v2">v2</option>
            </select>
          </Field>
          <Field :label="t('creator.pieceSize')">
            <select v-model="form.pieceSize" class="select">
              <option :value="0">{{ t('creator.auto') }}</option>
              <option v-for="size in pieceSizes" :key="size" :value="size">{{ bytes(size) }}</option>
            </select>
          </Field>
          <Toggle v-model="form.ignoreDotfiles" :label="t('creator.ignoreDotfiles')" :hint="t('creator.ignoreDotfilesHint')" />
          <template v-if="!libtorrent2">
            <Toggle v-model="form.optimizeAlignment" :label="t('creator.align')" />
            <Field v-if="form.optimizeAlignment" :label="t('creator.alignLimit')">
              <input v-model.number="form.paddedFileSizeLimit" class="input num" type="number" min="0" required inputmode="numeric" />
            </Field>
          </template>
          <Field :label="t('creator.destination')" :hint="t('creator.destinationHint')"><PathInput v-model="destination" mode="all" /></Field>
          <Field :label="t('creator.webSeeds')" :hint="t('creator.webSeedsHint')">
            <textarea v-model="form.webSeedURLs" class="textarea urls" rows="2" autocapitalize="off" autocorrect="off" spellcheck="false" />
          </Field>
          <Field :label="t('creator.comment')"><textarea v-model="form.comments" class="textarea urls" rows="2" /></Field>
          <Field :label="t('creator.source')"><input v-model="form.source" class="input" autocapitalize="off" /></Field>
        </div>
      </details>
    </form>
    <template #footer>
      <button form="create" class="btn primary" :disabled="!ready || busy || !form.sourcePath.trim()">{{ t('creator.create') }}</button>
    </template>
  </Sheet>
</template>

<style scoped>
.urls { min-height: 68px; max-height: 200px; field-sizing: content; }
details { border-top: 1px solid var(--line); }
summary { min-height: 48px; font-weight: 550; cursor: pointer; list-style: none; }
summary::-webkit-details-marker { display: none; }
summary svg { margin-left: -2px; color: var(--muted); transition: transform var(--fast); }
details[open] summary svg { transform: rotate(90deg); }
details > .col { padding-top: var(--s2); }
</style>
