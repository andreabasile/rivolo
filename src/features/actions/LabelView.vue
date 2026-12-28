<script setup lang="ts">
import { tagsOf } from '@/lib/labels'
import { computed, ref } from 'vue'
import { Plus, X } from 'lucide-vue-next'
import { post } from '@/lib/api'
import { appPrefs } from '@/lib/app-prefs'
import { ask } from '@/lib/feedback'
import { t } from '@/lib/i18n'
import { store } from '@/lib/sync'
import type { Torrent } from '@/lib/types'
import MenuItem from '@/ui/MenuItem.vue'
import { act } from './index'
import { joinHashes, typedLabel } from './selection'

/** Pick or create: one category, or any number of tags. */
const { kind, torrents } = defineProps<{ kind: 'category' | 'tags'; torrents: Torrent[] }>()
const emit = defineEmits<{ done: [] }>()

const query = ref('')
const name = computed(() => query.value.trim())
const labels = computed(() => {
  const names = kind === 'tags' ? store.tags : Object.keys(store.categories)
  return [...names].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
})
const matches = computed(() => labels.value.filter((x) => x.toLowerCase().includes(name.value.toLowerCase())))
const count = (label: string) =>
  torrents.filter((x) => (kind === 'tags' ? tagsOf(x).includes(label) : x.category === label)).length
const partly = (n: number) => (n > 0 && n < torrents.length ? t('actions.someOf', { some: n, total: torrents.length }) : undefined)

async function setCategory(category: string, create = false) {
  const done = await act(async () => {
    if (create) await post('torrents/createCategory', { category })
    await post('torrents/setCategory', { hashes: joinHashes(torrents), category })
  }, category ? t('actions.categorySet', { name: category }) : t('actions.categoryCleared'))
  if (done) emit('done')
}

// qBittorrent separates tags with commas, so one entry can hold several; unknown ones are created.
const addTags = (text: string) =>
  act(() => post('torrents/addTags', { hashes: joinHashes(torrents), tags: text.split(',').map((x) => x.trim()).filter(Boolean).join(',') }))
const removeTag = (tag: string) =>
  act(() => post('torrents/removeTags', { hashes: joinHashes(torrents), tags: tag }))

async function removeAllTags() {
  const confirmed = appPrefs.value.confirm_remove_all_tags === false
    || (await ask({ title: t('actions.removeAllTagsAsk'), confirm: t('common.remove'), danger: true }))
  if (confirmed) await act(() => post('torrents/removeTags', { hashes: joinHashes(torrents) }))
}

function pick(label: string) {
  if (kind === 'category') return setCategory(label)
  return count(label) === torrents.length ? removeTag(label) : addTags(label)
}
async function create() {
  if (kind === 'category') return setCategory(name.value, true)
  if (await addTags(name.value)) query.value = ''
}
// Enter only ever applies the typed name: never a partial match, never a removal.
function submit() {
  const choice = typedLabel(query.value, labels.value)
  if (choice) void (kind === 'category' && !choice.isNew ? setCategory(choice.name) : create())
}
</script>

<template>
  <form @submit.prevent="submit">
    <input v-model="query" class="input" enterkeyhint="done" autocomplete="off" autocapitalize="off" :aria-label="t(kind === 'tags' ? 'actions.findTag' : 'actions.findCategory')" :placeholder="t(kind === 'tags' ? 'actions.findTag' : 'actions.findCategory')" />
  </form>
  <ul class="list">
    <li v-if="kind === 'category' && !name"><MenuItem :label="t('actions.noCategory')" :checked="count('') === torrents.length" :value="partly(count(''))" @click="setCategory('')" /></li>
    <li v-for="label in matches" :key="label"><MenuItem :label :checked="count(label) === torrents.length" :value="partly(count(label))" @click="pick(label)" /></li>
    <li v-if="name && !labels.includes(name)"><MenuItem :label="t('actions.create', { name })" :icon="Plus" @click="create" /></li>
    <li v-if="kind === 'tags' && !name && torrents.some((x) => x.tags)"><MenuItem :label="t('actions.removeAllTags')" :icon="X" danger @click="removeAllTags" /></li>
  </ul>
</template>

<style scoped>
form { padding: var(--s1) 0 var(--s2); }
</style>
