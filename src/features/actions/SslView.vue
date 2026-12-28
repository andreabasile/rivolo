<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ApiError, get, post } from '@/lib/api'
import { t } from '@/lib/i18n'
import type { Torrent } from '@/lib/types'
import Field from '@/ui/Field.vue'
import { act } from './index'

const { torrents } = defineProps<{ torrents: Torrent[] }>()
const emit = defineEmits<{ done: [] }>()

const hash = torrents[0]!.hash
const form = reactive({ ssl_certificate: '', ssl_private_key: '', ssl_dh_params: '' })
const status = ref<'loading' | 'ready' | 'failed'>('loading')

async function load() {
  status.value = 'loading'
  try {
    Object.assign(form, await get('torrents/SSLParameters', { hash }))
    status.value = 'ready'
  } catch {
    status.value = 'failed'
  }
}
onMounted(load)

async function save() {
  const done = await act(async () => {
    try {
      await post('torrents/setSSLParameters', { hash, ...form })
    } catch (e) {
      throw e instanceof ApiError && e.status === 415 ? new ApiError(415, t('actions.sslInvalid')) : e
    }
  }, t('actions.saved'))
  if (done) emit('done')
}
</script>

<template>
  <p v-if="status === 'loading'" class="muted">{{ t('common.loading') }}</p>
  <div v-else-if="status === 'failed'" class="col">
    <p class="muted">{{ t('common.networkError') }}</p>
    <button type="button" class="btn" @click="load">{{ t('common.retry') }}</button>
  </div>
  <form v-else id="action-form" class="col" @submit.prevent="save">
    <p class="muted small">{{ t('actions.sslText') }}</p>
    <Field :label="t('actions.sslCertificate')"><textarea v-model="form.ssl_certificate" class="textarea pem" required spellcheck="false" placeholder="-----BEGIN CERTIFICATE-----" /></Field>
    <Field :label="t('actions.sslKey')"><textarea v-model="form.ssl_private_key" class="textarea pem" required spellcheck="false" placeholder="-----BEGIN PRIVATE KEY-----" /></Field>
    <Field :label="t('actions.sslDh')"><textarea v-model="form.ssl_dh_params" class="textarea pem" required spellcheck="false" placeholder="-----BEGIN DH PARAMETERS-----" /></Field>
  </form>
</template>

<style scoped>
.pem { font-family: var(--mono); }
</style>
