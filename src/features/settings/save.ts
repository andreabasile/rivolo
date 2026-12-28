import { ApiError, post } from '@/lib/api'
import { appPrefs, loadAppPrefs, type AppPrefs } from '@/lib/app-prefs'
import { t } from '@/lib/i18n'
import { beginSave, buildPayload, draft, endSave, notAccepted, read, watchedPayload } from './draft'
import { byKey } from './schema'

export type Outcome =
  | { kind: 'saved' }
  | { kind: 'adjusted'; keys: string[] }
  /** the web interface answers somewhere else now */
  | { kind: 'moved'; url: string }
  /** saved, but the server now refuses this page's address */
  | { kind: 'locked' }
  | { kind: 'failed'; message: string }

export const payload = () => buildPayload(draft, read, byKey)

function newAddress(sent: AppPrefs) {
  const url = new URL(location.href)
  if ('use_https' in sent) url.protocol = sent.use_https ? 'https:' : 'http:'
  if ('web_ui_port' in sent) url.port = String(sent.web_ui_port)
  if (sent.web_ui_address && !['*', '0.0.0.0', '::'].includes(sent.web_ui_address)) url.hostname = sent.web_ui_address.includes(':') ? `[${sent.web_ui_address}]` : sent.web_ui_address
  return url.href
}

/** An answer from qBittorrent itself, not from a reverse proxy that cannot reach it. */
const answered = (e: unknown): e is ApiError => e instanceof ApiError && ![502, 503, 504].includes(e.status)

export async function save(sent: AppPrefs): Promise<Outcome> {
  beginSave()
  const outcome = await send(sent)
  // After a failure nothing is known to be saved: the draft stays, so Save can be pressed again.
  endSave(outcome.kind !== 'failed')
  return outcome
}

/** Not saveAppPrefs(): a refused change and a server that no longer answers here need different messages. */
async function send(sent: AppPrefs): Promise<Outcome> {
  const moves = ['web_ui_port', 'web_ui_address', 'use_https'].some((key) => key in sent)
  const body = sent.scan_dirs ? { ...sent, scan_dirs: watchedPayload(appPrefs.value.scan_dirs, sent.scan_dirs) } : sent
  try {
    await post('app/setPreferences', { json: JSON.stringify(body) })
  } catch (e) {
    if (answered(e)) {
      // qBittorrent applies the keys it read before the wrong one.
      await loadAppPrefs().catch(() => {})
      return { kind: 'failed', message: e.message }
    }
    // The connection can close before the answer when the address changes.
    if (!moves) return { kind: 'failed', message: t('settings.unverified') }
  }
  try {
    await loadAppPrefs()
  } catch (e) {
    // 401: the Host header is refused. On 403 the sign-in page has already appeared.
    if (answered(e)) return { kind: e.status === 401 ? 'locked' : 'saved' }
    return moves ? { kind: 'moved', url: newAddress(sent) } : { kind: 'failed', message: t('settings.unverified') }
  }
  const keys = notAccepted(sent, appPrefs.value).filter((key) => byKey[key])
  return keys.length ? { kind: 'adjusted', keys } : { kind: 'saved' }
}
