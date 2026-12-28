<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ChevronRight, Cookie as CookieIcon, Plus } from 'lucide-vue-next'
import { get, post } from '@/lib/api'
import { ask, attempt } from '@/lib/feedback'
import { date } from '@/lib/format'
import { t } from '@/lib/i18n'
import Empty from '@/ui/Empty.vue'
import Field from '@/ui/Field.vue'
import Page from '@/ui/Page.vue'
import Sheet from '@/ui/Sheet.vue'
import { fromInput, fromServer, replaceCookie, toInput, type Cookie } from './cookies'

const cookies = ref<Cookie[] | null>(null)
const failed = ref(false)
const fetchCookies = async () => (await get<Cookie[]>('app/cookies')).map(fromServer)
async function load() {
  failed.value = false
  try {
    cookies.value = await fetchCookies()
  } catch {
    failed.value = true
  }
}
onMounted(load)

const sorted = computed(() => [...(cookies.value ?? [])].sort((a, b) => a.domain.localeCompare(b.domain) || a.name.localeCompare(b.name)))
const expiry = (c: Cookie) => {
  if (!c.expirationDate) return t('system.sessionCookie')
  return t(c.expirationDate * 1000 <= Date.now() ? 'system.expiredOn' : 'system.expiresOn', { date: date(c.expirationDate) })
}

const editing = ref<{ old: Cookie | null } | null>(null)
const form = reactive({ domain: '', path: '/', name: '', value: '', expires: '' })
const tried = ref(false)
const missing = (key: 'domain' | 'name') => (tried.value && !form[key].trim() ? t('system.required') : undefined)
function edit(old: Cookie | null) {
  tried.value = false
  Object.assign(form, old ?? { domain: '', path: '/', name: '', value: '' }, { expires: toInput(old?.expirationDate) })
  editing.value = { old }
}

/** The API only takes the whole list: apply the change to a fresh one, so cookies set meanwhile survive. */
async function change(old: Cookie | null, next: Cookie | null, success: string) {
  const ok = await attempt(async () => {
    await post('app/setCookies', { cookies: JSON.stringify(replaceCookie(await fetchCookies(), old, next)) })
    cookies.value = await fetchCookies()
  }, success)
  if (ok) editing.value = null
}
function save() {
  tried.value = true
  const old = editing.value!.old
  if (missing('domain') || missing('name')) return
  // The field has no seconds: keep the original date when it was not touched.
  const expirationDate = form.expires === toInput(old?.expirationDate) ? old?.expirationDate : fromInput(form.expires)
  return change(old, { domain: form.domain.trim(), path: form.path.trim(), name: form.name.trim(), value: form.value, expirationDate }, t('system.cookieSaved'))
}
async function remove() {
  const old = editing.value!.old!
  editing.value = null
  if (await ask({ title: t('system.deleteCookie'), text: t('system.deleteCookieText', { name: old.name, domain: old.domain }), confirm: t('common.delete'), danger: true }))
    await change(old, null, t('system.cookieDeleted'))
}
</script>

<template>
  <Page :title="t('system.cookies')" back="/more">
    <template #actions>
      <button type="button" class="icon-btn" :aria-label="t('system.addCookie')" :title="t('system.addCookie')" :disabled="!cookies" @click="edit(null)"><Plus /></button>
    </template>
    <div class="wrap">
      <Empty v-if="failed" :icon="CookieIcon" :title="t('common.networkError')"><button type="button" class="btn" @click="load">{{ t('common.retry') }}</button></Empty>
      <p v-else-if="!cookies" class="muted">{{ t('common.loading') }}</p>
      <Empty v-else-if="!cookies.length" :icon="CookieIcon" :title="t('system.noCookies')" :text="t('system.cookiesHint')"><button type="button" class="btn primary" @click="edit(null)">{{ t('system.addCookie') }}</button></Empty>
      <template v-else>
        <p class="muted small hint">{{ t('system.cookiesHint') }}</p>
        <ul class="list">
          <li v-for="(cookie, i) in sorted" :key="i">
            <button type="button" class="cookie row" @click="edit(cookie)">
              <span class="grow">
                <span class="break name">{{ cookie.name }}</span>
                <span class="break muted small">{{ cookie.domain }}{{ cookie.path }}</span>
                <span class="muted small num">{{ expiry(cookie) }}</span>
              </span>
              <ChevronRight class="muted" aria-hidden="true" />
            </button>
          </li>
        </ul>
      </template>
    </div>
    <Sheet v-if="editing" :title="t(editing.old ? 'system.editCookie' : 'system.addCookie')" @close="editing = null">
      <form id="cookie" class="col" novalidate autocomplete="off" @submit.prevent="save">
        <Field :label="t('system.domain')" :error="missing('domain')"><input v-model="form.domain" class="input" inputmode="url" placeholder="tracker.example.org" autocapitalize="off" autocorrect="off" spellcheck="false" :aria-invalid="!!missing('domain')" /></Field>
        <Field :label="t('system.path')"><input v-model="form.path" class="input" autocapitalize="off" autocorrect="off" spellcheck="false" /></Field>
        <Field :label="t('common.name')" :error="missing('name')"><input v-model="form.name" class="input" autocapitalize="off" autocorrect="off" spellcheck="false" :aria-invalid="!!missing('name')" /></Field>
        <Field :label="t('system.value')"><textarea v-model="form.value" class="textarea mono" autocapitalize="off" spellcheck="false" /></Field>
        <Field :label="t('system.expires')" :hint="t('system.expiresHint')"><input v-model="form.expires" class="input" type="datetime-local" /></Field>
      </form>
      <template #footer>
        <button v-if="editing.old" type="button" class="btn delete" @click="remove">{{ t('common.delete') }}</button>
        <button type="button" class="btn" @click="editing = null">{{ t('common.cancel') }}</button>
        <button form="cookie" class="btn primary">{{ t('common.save') }}</button>
      </template>
    </Sheet>
  </Page>
</template>

<style scoped>
.wrap { max-width: 720px; }
.hint { padding-bottom: var(--s2); }
.cookie { width: 100%; padding: var(--s3) 0; text-align: left; }
.cookie .grow > span { display: block; }
.name { font-weight: 550; }
.delete { color: var(--danger); }
</style>
