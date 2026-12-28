<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { post } from '@/lib/api'
import { appPrefs } from '@/lib/app-prefs'
import { ask } from '@/lib/feedback'
import { t } from '@/lib/i18n'
import Field from '@/ui/Field.vue'
import Sheet from '@/ui/Sheet.vue'
import UnitInput from '@/ui/UnitInput.vue'
import { change, folders, isInside, joinPath, moveItem, nodes, parentPath, type FeedNode } from './feeds'
import { folderRoute } from './routes'

/** Adds a feed or folder, or edits `node`. */
const { kind, node, parent = '' } = defineProps<{ kind: 'feed' | 'folder'; node?: FeedNode; /** folder preselected when adding */ parent?: string }>()
const emit = defineEmits<{ close: [] }>()
const router = useRouter()

const seconds = node?.feed?.refreshInterval ?? 0
const form = reactive({
  url: node?.feed?.url ?? '', name: node?.name ?? '', folder: node ? parentPath(node.path) : parent,
  minutes: (seconds ? seconds / 60 : '') as number | '',
})
const tried = ref(false)
const busy = ref(false)
// A folder cannot be moved into itself.
const targets = computed(() => folders.value.filter((f) => !node || node.feed || !isInside(f.path, node.path)))
const target = computed(() => joinPath(form.folder, form.name.trim()))

const occupant = computed(() => (form.name.trim() && target.value !== node?.path ? nodes.value.find((n) => n.path === target.value) : undefined))
/** A folder can be merged into another one: an interrupted move is completed that way. */
const merging = computed(() => !!node && !node.feed && !!occupant.value && !occupant.value.feed)

const errors = computed(() => ({
  url: kind === 'feed' && !form.url.trim() ? t('rss.required') : '',
  name: form.name.includes('\\') ? t('rss.noBackslash')
    : !form.name.trim() && (node || kind === 'folder') ? t('rss.required')
    : occupant.value && !merging.value ? t('rss.nameTaken') : '',
  // NaN while the text is not a number.
  minutes: form.minutes !== '' && !(form.minutes > 0) ? t('rss.intervalInvalid') : '',
}))

async function submit() {
  tried.value = true
  if (busy.value || Object.values(errors.value).some(Boolean)) return
  if (merging.value && !await ask({ title: t('rss.merge'), text: t('rss.mergeText', { name: form.name.trim() }), confirm: t('rss.mergeButton') })) return
  busy.value = true
  const url = form.url.trim()
  const interval = Math.round((form.minutes || 0) * 60)
  const path = target.value
  const ok = await change(async () => {
    if (!node) {
      if (kind === 'folder') return post('rss/addFolder', { path })
      // Without a name qBittorrent uses the URL, then the title once the feed is fetched.
      const added = form.name.trim() ? path : joinPath(form.folder, url)
      await post('rss/addFeed', { url, path: added, refreshInterval: interval })
      // With automatic updates off, a new feed would stay empty until refreshed by hand.
      if (!appPrefs.value.rss_processing_enabled) await post('rss/refreshItem', { itemPath: added }).catch(() => {})
      return
    }
    if (path !== node.path) await moveItem(node, path)
    // Before the tree reloads, or the page would look for the old path.
    if (!node.feed) return router.replace(folderRoute(path)).then(() => emit('close'))
    if (interval !== seconds) await post('rss/setFeedRefreshInterval', { path, refreshInterval: interval })
    if (url !== node.feed.url) await post('rss/setFeedURL', { path, url })
  })
  busy.value = false
  if (ok) emit('close')
}
</script>

<template>
  <Sheet :title="node ? t(kind === 'feed' ? 'rss.editFeed' : 'rss.editFolder') : t(kind === 'feed' ? 'rss.addFeed' : 'rss.addFolder')" @close="emit('close')">
    <form id="feed" class="col" novalidate @submit.prevent="submit">
      <Field v-if="kind === 'feed'" :label="t('rss.feedUrl')" :error="tried ? errors.url : ''">
        <input v-model="form.url" class="input" type="url" autofocus autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="https://" :aria-invalid="tried && !!errors.url" />
      </Field>
      <Field :label="t('rss.feedName')" :hint="kind === 'feed' && !node ? t('rss.feedNameHint') : ''" :error="tried ? errors.name : ''">
        <input v-model="form.name" class="input" :autofocus="kind === 'folder'" autocomplete="off" :aria-invalid="tried && !!errors.name" />
      </Field>
      <Field v-if="targets.length || form.folder" :label="t('rss.folder')">
        <select v-model="form.folder" class="select">
          <option value="">{{ t('rss.topLevel') }}</option>
          <option v-for="f in targets" :key="f.path" :value="f.path">{{ f.path.replaceAll('\\', ' / ') }}</option>
        </select>
      </Field>
      <Field v-if="kind === 'feed'" :label="t('rss.interval')" :hint="t('rss.intervalHint', { m: appPrefs.rss_refresh_interval ?? 30 })" :error="tried ? errors.minutes : ''">
        <UnitInput v-model="form.minutes" decimal :unit="t('rss.minutes')" :invalid="tried && !!errors.minutes" />
      </Field>
    </form>
    <template #footer>
      <button form="feed" class="btn primary block" :disabled="busy">{{ node ? t('common.save') : t('common.add') }}</button>
    </template>
  </Sheet>
</template>
