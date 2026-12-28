<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { Trash2 } from 'lucide-vue-next'
import { ApiError } from '@/lib/api'
import { ask, toast } from '@/lib/feedback'
import { t } from '@/lib/i18n'
import Field from '@/ui/Field.vue'
import PathInput from '@/ui/PathInput.vue'
import Sheet from '@/ui/Sheet.vue'
import Toggle from '@/ui/Toggle.vue'
import { install, loadPlugins, plugins, pluginsError, setEnabled, uninstall, update, type Outcome, type Plugin } from './plugins'
import { hostOf } from './results'

defineEmits<{ close: [] }>()
const source = ref('')
const problem = ref('')
const busy = ref<'install' | 'update'>()

onMounted(() => loadPlugins())
watch(source, () => (problem.value = ''))

async function run(kind: 'install' | 'update', action: () => Promise<Outcome>) {
  busy.value = kind
  try {
    return await action()
  } catch (e) {
    return { ok: false, text: e instanceof ApiError ? e.message : t('common.networkError') }
  } finally {
    busy.value = undefined
  }
}

async function submit() {
  const value = source.value.trim()
  if (!value || busy.value) return
  problem.value = ''
  const outcome = await run('install', () => install(value))
  if (!outcome.ok) return void (problem.value = outcome.text)
  source.value = ''
  toast(outcome.text)
}

async function checkUpdates() {
  const outcome = await run('update', update)
  toast(outcome.text, { error: !outcome.ok })
}

async function confirmUninstall(plugin: Plugin) {
  const name = plugin.fullName
  if (await ask({ title: t('search.uninstallTitle', { name }), text: t('search.uninstallText'), confirm: t('search.uninstall'), danger: true }))
    await uninstall(plugin)
}
</script>

<template>
  <Sheet :title="t('search.plugins')" @close="$emit('close')">
    <p v-if="pluginsError" class="muted">{{ t('search.loadError') }}</p>
    <p v-else-if="!plugins" class="muted">{{ t('common.loading') }}</p>
    <p v-else-if="!plugins.length" class="muted">{{ t('search.noPluginsText') }}</p>
    <ul v-else class="list">
      <li v-for="plugin in plugins" :key="plugin.name" class="row">
        <Toggle class="grow break" :model-value="plugin.enabled" :label="plugin.fullName" :hint="`${plugin.version} · ${hostOf(plugin.url)}`" @update:model-value="setEnabled(plugin, $event)" />
        <button type="button" class="icon-btn" :aria-label="t('search.uninstallName', { name: plugin.fullName })" @click="confirmUninstall(plugin)"><Trash2 /></button>
      </li>
    </ul>

    <form class="install" @submit.prevent="submit">
      <h3>{{ t('search.installTitle') }}</h3>
      <Field :label="t('search.source')" :hint="t('search.trust')" :error="problem">
        <PathInput v-model="source" mode="files" placeholder="https://… /downloads/plugin.py" />
      </Field>
      <div class="row">
        <button class="btn" :disabled="!source.trim() || !!busy">{{ busy === 'install' ? t('search.installing') : t('search.install') }}</button>
        <a class="btn ghost" href="https://plugins.qbittorrent.org" target="_blank" rel="noopener noreferrer">{{ t('search.find') }}</a>
      </div>
    </form>
    <p class="muted small legal">{{ t('search.officialHint') }} {{ t('search.legal') }}</p>
    <template v-if="plugins" #footer>
      <button type="button" class="btn" :disabled="!!busy" @click="checkUpdates">{{ busy === 'update' ? t('search.checking') : t(plugins.length ? 'search.checkUpdates' : 'search.official') }}</button>
    </template>
  </Sheet>
</template>

<style scoped>
li { min-height: 60px; }
.install { display: flex; flex-direction: column; gap: var(--s3); padding-top: var(--s5); }
.install .btn { text-decoration: none; }
.legal { padding-top: var(--s4); }
</style>
