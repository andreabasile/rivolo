import { ref } from 'vue'
import { ApiError, get, post } from '@/lib/api'
import { ask, attempt } from '@/lib/feedback'
import { t } from '@/lib/i18n'
import { stopSync } from '@/lib/sync'

/** on: normal use; stopping: asked to quit, still answering; off: no answer; back: something started it again. */
export type Power = 'on' | 'stopping' | 'off' | 'back'
export const power = ref<Power>('on')

/** `reply` is the launch time, or the HTTP status of a failure (0 when nothing answered). */
export function nextPower(now: Power, launched: number, reply: { launch: number } | { status: number }): Power {
  if ('launch' in reply) return now === 'off' || reply.launch !== launched ? 'back' : 'stopping'
  // Sessions live in memory, so being refused means a new process. A proxy in front answers 5xx for a dead one.
  return reply.status === 401 || reply.status === 403 ? 'back' : 'off'
}

const launchTime = async (signal?: AbortSignal) => (await get<{ launch_time: number }>('app/processInfo', {}, signal)).launch_time

async function watchPower(launched: number) {
  const reply = await launchTime(AbortSignal.timeout(5000))
    .then((launch) => ({ launch }), (e) => ({ status: e instanceof ApiError ? e.status : 0 }))
  power.value = nextPower(power.value, launched, reply)
  if (power.value !== 'back') setTimeout(() => void watchPower(launched), 1500)
}

export async function shutDown() {
  if (!await ask({ title: t('system.shutdownTitle'), text: t('system.shutdownText'), confirm: t('system.shutdown'), danger: true })) return
  let launched = 0
  const ok = await attempt(async () => {
    launched = await launchTime()
    await post('app/shutdown')
  })
  if (!ok) return
  power.value = 'stopping'
  stopSync()
  void watchPower(launched)
}
