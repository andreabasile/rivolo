import { computed, ref } from 'vue'
import { ApiError, get, post } from '@/lib/api'
import { attempt } from '@/lib/feedback'
import { t } from '@/lib/i18n'
import { logAfter, logMark, poll } from './log'

export interface Plugin {
  name: string; fullName: string; version: string; url: string; enabled: boolean
  supportedCategories: { id: string; name: string }[]
}

/** null until loaded. */
export const plugins = ref<Plugin[] | null>(null)
export const pluginsError = ref(false)
export const pythonMissing = ref(false)

export async function loadPlugins(checkPython = true) {
  try {
    const list = await get<Plugin[]>('search/plugins')
    if (list.length) pythonMissing.value = false
    else if (checkPython) pythonMissing.value = await isPythonMissing()
    plugins.value = list.sort((a, b) => a.fullName.localeCompare(b.fullName))
    pluginsError.value = false
  } catch {
    pluginsError.value = true
  }
}

/** Only search/start checks for Python (409). With no plugins installed the probe finds nothing and is deleted at once. */
async function isPythonMissing() {
  try {
    const { id } = await post<{ id: number }>('search/start', { pattern: 'python', category: 'all', plugins: 'enabled' })
    await post('search/delete', { id })
    return false
  } catch (e) {
    if (e instanceof ApiError && e.status === 409) return true
    throw e
  }
}

export const pluginLabel = (name: string) => plugins.value?.find((p) => p.name === name)?.fullName || name

const categoryNames: Record<string, () => string> = {
  all: () => t('search.allCategories'), anime: () => t('search.anime'), books: () => t('search.books'),
  games: () => t('search.games'), movies: () => t('search.movies'), music: () => t('search.music'),
  pictures: () => t('search.pictures'), software: () => t('search.software'), tv: () => t('search.tv'),
}

/** 'enabled', 'all' or one plugin name, as search/start takes it. */
export const chosenPlugins = ref('enabled')
export const chosenCategory = ref('all')
export const usablePlugins = computed(() =>
  (plugins.value ?? []).filter((p) => chosenPlugins.value === 'all' || (chosenPlugins.value === 'enabled' ? p.enabled : p.name === chosenPlugins.value)))
export const categories = computed(() => {
  const ids = new Set(usablePlugins.value.flatMap((p) => p.supportedCategories.map((c) => c.id)))
  ids.delete('all')
  return ['all', ...[...ids].sort()].map((id) => ({ id, name: categoryNames[id]?.() ?? id }))
})

export async function setEnabled(plugin: Plugin, enable: boolean) {
  plugin.enabled = enable
  if (!(await attempt(() => post('search/enablePlugin', { names: plugin.name, enable })))) plugin.enabled = !enable
}

export async function uninstall(plugin: Plugin) {
  if (await attempt(() => post('search/uninstallPlugin', { names: plugin.name }), t('search.uninstalled', { name: plugin.fullName })))
    await loadPlugins()
}

export type Outcome = { ok: boolean; text: string }
const versions = () => new Map((plugins.value ?? []).map((p) => [p.name, p.version]))
function changedSince(before: Map<string, string>) {
  return (plugins.value ?? []).filter((p) => before.get(p.name) !== p.version)
}

/** Installs from a URL or a path on the server, and waits for the real outcome. */
export async function install(source: string): Promise<Outcome> {
  const isUrl = /^(https?|ftp):/i.test(source)
  // The server names the plugin after the file.
  const name = source.replace(/[?#].*$/, '').split(/[/\\]/).pop()!.replace(/\.py$/i, '')
  if (!isUrl && !/\.py$/.test(source)) return { ok: false, text: t('search.notPython') }
  await loadPlugins()
  const before = versions()
  const mark = await logMark()
  await post('search/installPlugin', { sources: source })
  // Paths are installed before the reply; URLs are downloaded afterwards.
  const outcome = await poll(isUrl ? 30 : 1, async () => {
    await loadPlugins(false)
    const added = changedSince(before)[0]
    if (added) return { ok: true, text: t('search.installed', { name: added.fullName, version: added.version }) }
    const entry = (await logAfter(mark)).find((e) => e.message.includes(`"${name}"`))
    if (!entry) return
    return { ok: false, text: before.has(name) ? t('search.sameVersion', { name, version: before.get(name)! }) : t('search.unsupported', { name }) }
  })
  return outcome ?? { ok: false, text: isUrl ? t('search.downloadFailed') : t('search.fileNotFound') }
}

/** Checks the official plugins; the server installs newer versions by itself. */
export async function update(): Promise<Outcome> {
  await loadPlugins()
  const before = versions()
  const mark = await logMark()
  await post('search/updatePlugins')
  let last: string | undefined
  let quiet = 0
  await poll(30, async () => {
    // The log is in the server's language, but "plugin" is the same word in most of them.
    const message = (await logAfter(mark)).filter((e) => e.type === 2 && /plug-?in/i.test(e.message)).pop()?.message
    quiet = message === last ? quiet + 1 : 0
    last = message
    return last && quiet >= 3 ? true : undefined
  })
  await loadPlugins()
  const changed = changedSince(before)
  if (changed.length) return { ok: true, text: t('search.updated', { names: changed.map((p) => `${p.fullName} ${p.version}`).join(', ') }) }
  return { ok: !!last, text: last ?? t('search.noAnswer') }
}
