<script setup lang="ts">
import { nextTick, ref, useTemplateRef } from 'vue'
import { ApiError, authenticated, post } from '@/lib/api'
import { t } from '@/lib/i18n'
import Field from '@/ui/Field.vue'

const username = ref('')
const password = ref('')
const error = ref('')
const busy = ref(false)
const secret = useTemplateRef('secret')

async function login() {
  busy.value = true
  error.value = ''
  try {
    await post('auth/login', { username: username.value, password: password.value })
    authenticated.value = true
  } catch (e) {
    const status = e instanceof ApiError ? e.status : 0
    error.value = t(status === 401 ? 'system.wrongCredentials' : status === 403 ? 'system.loginBanned' : 'system.loginUnreachable')
    if (status === 401) password.value = ''
    busy.value = false
    await nextTick()
    secret.value?.focus()
  }
}
</script>

<template>
  <main>
    <form class="col" method="post" @submit.prevent="login">
      <header>
        <img src="/icon.svg" alt="" width="48" height="48">
        <h1>qBittorrent</h1>
      </header>
      <Field :label="t('system.username')">
        <input id="username" v-model="username" class="input" name="username" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" autofocus required />
      </Field>
      <Field :label="t('system.password')">
        <input id="password" ref="secret" v-model="password" class="input" type="password" name="password" autocomplete="current-password" required :aria-invalid="!!error" aria-describedby="login-error" />
      </Field>
      <p id="login-error" class="error small" role="alert">{{ error }}</p>
      <button class="btn primary block" :disabled="busy">{{ t(busy ? 'system.loggingIn' : 'system.login') }}</button>
    </form>
  </main>
</template>

<style scoped>
main { min-height: 100dvh; display: grid; place-items: center; padding: var(--s5); }
form { width: 100%; max-width: 320px; margin-bottom: 12vh; }
header { display: grid; gap: var(--s3); margin-bottom: var(--s3); }
.error { color: var(--danger); }
.error:empty { display: none; }
</style>
