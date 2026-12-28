import { post } from '@/lib/api'
import { attempt } from '@/lib/feedback'
import { ratio } from '@/lib/format'
import { t } from '@/lib/i18n'
import { refresh, store } from '@/lib/sync'

/** The server sends text, with something that is not a number when nothing was downloaded yet. */
export const globalRatio = (text: string) => (Number.isFinite(Number(text)) ? ratio(Number(text)) : text)

export async function toggleSession() {
  const paused = store.server.session_state
  const run = () => (paused ? post('transfer/resumeSession') : post('transfer/pauseSession'))
  await attempt(run, t(paused ? 'system.sessionResumed' : 'system.sessionPaused'))
  await refresh()
}

export async function setAlternativeLimits(on: boolean) {
  await attempt(() => post('transfer/setSpeedLimitsMode', { mode: on ? 1 : 0 }), t(on ? 'system.altOn' : 'system.altOff'))
  await refresh()
}
