import { ref } from 'vue'
import { get, post } from './api'

export type AppPrefs = Record<string, any>

/** qBittorrent's own preferences (app/preferences). */
export const appPrefs = ref<AppPrefs>({})
export const loadAppPrefs = async () => (appPrefs.value = await get<AppPrefs>('app/preferences'))

/** Sends only the given keys, then reloads what the server actually accepted. */
export async function saveAppPrefs(changes: AppPrefs) {
  await post('app/setPreferences', { json: JSON.stringify(changes) })
  await loadAppPrefs()
}
