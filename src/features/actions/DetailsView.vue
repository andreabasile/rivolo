<script setup lang="ts">
import { ref } from 'vue'
import { post } from '@/lib/api'
import { t } from '@/lib/i18n'
import type { Torrent } from '@/lib/types'
import Field from '@/ui/Field.vue'
import { act } from './index'
import { common, joinHashes } from './selection'

const { torrents } = defineProps<{ torrents: Torrent[] }>()
const emit = defineEmits<{ done: [] }>()

const single = torrents.length === 1 ? torrents[0] : undefined
const name = ref(single?.name ?? '')
const oldComment = common(torrents, 'comment')
const comment = ref(oldComment ?? '')

async function save() {
  const done = await act(async () => {
    if (single && name.value.trim() !== single.name) await post('torrents/rename', { hash: single.hash, name: name.value })
    if (comment.value !== (oldComment ?? '')) await post('torrents/setComment', { hashes: joinHashes(torrents), comment: comment.value })
  }, t('actions.saved'))
  if (done) emit('done')
}
</script>

<template>
  <form id="action-form" class="col" @submit.prevent="save">
    <Field v-if="single" :label="t('common.name')"><input v-model="name" class="input" required pattern=".*\S.*" autocomplete="off" /></Field>
    <Field :label="t('actions.comment')" :hint="oldComment === undefined ? t('actions.keepMixed') : undefined">
      <textarea v-model="comment" class="textarea" :placeholder="oldComment === undefined ? t('actions.mixed') : undefined" />
    </Field>
  </form>
</template>
