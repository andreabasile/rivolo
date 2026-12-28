import { reactive } from 'vue'
import { appPrefs, type AppPrefs } from '@/lib/app-prefs'
import type { Build, Entry, Read } from './schema'

/** Edited values only, keyed by preference. An empty draft means nothing to save. */
export const draft = reactive<AppPrefs>({})
export const read: Read = (key) => (key in draft ? draft[key] : appPrefs.value[key])

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/** Copy of the draft being saved; null when no save is running. */
let sending: AppPrefs | null = null

export function change(key: string, value: unknown) {
  // web_ui_password is write-only: undefined on the server, empty means unchanged.
  // During a save the server value is about to change, so an edit back to it must be remembered.
  if (!sending && same(value, appPrefs.value[key] ?? '')) delete draft[key]
  else draft[key] = value
}
export const beginSave = () => (sending = JSON.parse(JSON.stringify(draft)))
/** Call once the preferences are reloaded. After a successful save only the edits made meanwhile stay. */
export function endSave(saved: boolean) {
  const sent = sending ?? {}
  sending = null
  for (const key of Object.keys(draft)) {
    if (saved && key in sent && same(draft[key], sent[key])) delete draft[key]
    else change(key, draft[key])
  }
}
export const discard = () => Object.keys(draft).forEach((key) => delete draft[key])

/** Whether the server has this preference and its version supports it. */
export const isAvailable = (entry: Entry, prefs: AppPrefs, build: Build | null) =>
  (entry.from ?? entry.key) in prefs && (!entry.only || !build || entry.only(build))

/** The first entry that must be turned on before this one applies, or null when it applies now. */
export function blockedBy(entry: Entry, read: Read, byKey: Record<string, Entry>): Entry | null {
  if (!entry.needs) return null
  const parent = byKey[entry.needs.key]!
  const above = blockedBy(parent, read, byKey)
  if (above) return above
  return (entry.needs.test ? entry.needs.test(read) : read(parent.key)) ? null : parent
}

export interface Problem { message: string; params?: Record<string, string | number> }

const isFullPath = (path: string) => /^(\/|[a-z]:[\\/]|\\\\)/i.test(path)

/** Returns what is wrong with a value, as a message key of the settings area. */
export function validate(entry: Entry, value: any): Problem | null {
  if (entry.type === 'number') {
    if (value === entry.special) return null
    // An unparsable field is NaN.
    if (typeof value !== 'number' || Number.isNaN(value) || (!entry.decimal && !entry.scale && !Number.isInteger(value))) return { message: entry.decimal ? 'errDecimal' : 'errNumber' }
    const shown = value / (entry.scale ?? 1)
    const { min = 0, max = 0 } = entry
    if (shown < min || shown > max) return max >= 2147483647 ? { message: 'errMin', params: { min } } : { message: 'errRange', params: { min, max } }
    return null
  }
  if (entry.required && !String(value ?? '').trim()) return { message: 'errRequired' }
  if (entry.key === 'web_ui_username' && (value.length < 3 || value.includes(':'))) return { message: 'errUsername' }
  if (entry.key === 'web_ui_password' && value && value.length < 6) return { message: 'errPassword' }
  if (entry.key === 'python_executable_path' && /^["']|["']$/.test(value)) return { message: 'errQuotes' }
  if (entry.key === 'scan_dirs') {
    if (Object.keys(value).some((folder) => !isFullPath(folder))) return { message: 'errFolder' }
    if (Object.values(value).some((target) => typeof target === 'string' && !target.trim())) return { message: 'errFolderTarget' }
  }
  return null
}

/** Edited entries with a wrong value, plus required fields that the edits have just brought into play. */
export function problems(entries: Entry[], draft: AppPrefs, read: Read, byKey: Record<string, Entry>) {
  return entries.filter((entry) =>
    (entry.key in draft || (entry.needs && entry.needs.key in draft)) && !blockedBy(entry, read, byKey) && validate(entry, read(entry.key)))
}

/** The preferences to send: the edits, without invalid leftovers of hidden fields, plus the keys the API only accepts together. */
export function buildPayload(draft: AppPrefs, read: Read, byKey: Record<string, Entry>): AppPrefs {
  const out: AppPrefs = {}
  for (const [key, value] of Object.entries(draft)) {
    const problem = byKey[key] && validate(byKey[key], value)
    // Clearing a required field is fine while the feature that needs it is off.
    if (!problem || problem.message === 'errRequired') out[key] = value
  }
  for (const [hour, minute] of [['schedule_from_hour', 'schedule_from_min'], ['schedule_to_hour', 'schedule_to_min']] as const)
    if (hour in out || minute in out) Object.assign(out, { [hour]: read(hour), [minute]: read(minute) })
  if ('max_ratio' in out) out.max_ratio_enabled = out.max_ratio >= 0
  if ('max_seeding_time' in out) out.max_seeding_time_enabled = out.max_seeding_time >= 0
  if ('max_inactive_seeding_time' in out) out.max_inactive_seeding_time_enabled = out.max_inactive_seeding_time >= 0
  if ('listen_port' in out) out.random_port = out.listen_port === 0
  return out
}

/**
 * The folder list in the form that the API needs. It ignores 1 ("default save location") for a folder that
 * already has another target, but an empty path has the same meaning and is applied.
 */
export const watchedPayload = (before: AppPrefs = {}, after: AppPrefs): AppPrefs =>
  Object.fromEntries(Object.entries(after).map(([folder, target]) => [folder, target === 1 && folder in before && before[folder] !== 1 ? '' : target]))

const path = (text: string) => text.trim().replace(/(?<=[^/\\])[/\\]+$/, '')
function comparable(key: string, value: any): string {
  if (key === 'banned_IPs' || key === 'bypass_auth_subnet_whitelist')
    return [...new Set(String(value).split(/[\n,]/).map((line) => line.trim()).filter(Boolean))].sort().join('\n')
  if (key === 'scan_dirs')
    return JSON.stringify(Object.entries(value).map(([folder, target]) => [path(folder), typeof target === 'string' ? path(target) : target]).sort())
  return typeof value === 'string' ? path(value) : JSON.stringify(value)
}

/** Keys whose value on the server differs from what was sent, ignoring harmless normalisation. */
export const notAccepted = (sent: AppPrefs, server: AppPrefs) =>
  Object.keys(sent).filter((key) => key in server && comparable(key, sent[key]) !== comparable(key, server[key]))

/** Messages about edits that can cut the user off from this page. */
export function risks(sent: AppPrefs, before: AppPrefs): Problem[] {
  const found: Problem[] = []
  const add = (message: string, value = '') => { if (!found.some((risk) => risk.message === message)) found.push({ message, params: { value } }) }
  const after = { ...before, ...sent }
  if ('web_ui_port' in sent) add('risk_port', String(sent.web_ui_port))
  if ('web_ui_address' in sent && !['*', '', '0.0.0.0', '::'].includes(sent.web_ui_address.trim())) add('risk_address', sent.web_ui_address)
  if ('use_https' in sent) add(sent.use_https ? 'risk_httpsOn' : 'risk_httpsOff')
  else if (after.use_https && ('web_ui_https_cert_path' in sent || 'web_ui_https_key_path' in sent)) add('risk_cert')
  if (sent.alternative_webui_enabled === false) add('risk_altOff')
  if (after.alternative_webui_enabled && (sent.alternative_webui_enabled || 'alternative_webui_path' in sent)) add('risk_altPath')
  if (after.web_ui_host_header_validation_enabled && ('web_ui_host_header_validation_enabled' in sent || 'web_ui_domain_list' in sent)) add('risk_host', String(after.web_ui_port))
  if (sent.web_ui_password || 'web_ui_username' in sent) add('risk_login')
  if (sent.bypass_local_auth === false || sent.bypass_auth_subnet_whitelist_enabled === false
    || (after.bypass_auth_subnet_whitelist_enabled && before.bypass_auth_subnet_whitelist_enabled && 'bypass_auth_subnet_whitelist' in sent)) add('risk_bypass')
  if (after.web_ui_use_custom_http_headers_enabled && ('web_ui_use_custom_http_headers_enabled' in sent || 'web_ui_custom_http_headers' in sent)) add('risk_headers')
  if (sent.web_ui_csrf_protection_enabled) add('risk_csrf')
  return found
}

const fold = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
/** Every word must appear somewhere in the texts. */
export function matches(query: string, texts: string[]) {
  const haystack = fold(texts.join(' '))
  return fold(query).split(/\s+/).filter(Boolean).every((word) => haystack.includes(word))
}
