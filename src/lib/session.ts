import { post } from './api'
import { attempt } from './feedback'
import { t } from './i18n'
import { refresh, store } from './sync'

/** Pauses or resumes every transfer, without touching each torrent's own state. */
export async function toggleSession() {
  const paused = store.server.session_state
  await attempt(() => post(paused ? 'transfer/resumeSession' : 'transfer/pauseSession'), t(paused ? 'system.sessionResumed' : 'system.sessionPaused'))
  await refresh()
}

export async function setAlternativeLimits(on: boolean) {
  await attempt(() => post('transfer/setSpeedLimitsMode', { mode: on ? 1 : 0 }), t(on ? 'system.altOn' : 'system.altOff'))
  await refresh()
}
