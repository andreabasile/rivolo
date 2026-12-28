import { onScopeDispose, ref } from 'vue'

/** Runs `load` now and then every `interval` ms while the component lives and the page is visible. */
export function usePoll(load: () => Promise<unknown>, interval: () => number = () => 3000) {
  const loaded = ref(false)
  const failed = ref(false)
  let timer: ReturnType<typeof setTimeout> | undefined
  let inflight: Promise<void> | undefined
  let alive = true

  async function tick() {
    clearTimeout(timer)
    await (inflight ??= load()
      .then(() => {
        loaded.value = true
        failed.value = false
      }, () => void (failed.value = true))
      .finally(() => (inflight = undefined)))
    clearTimeout(timer)
    if (alive && !document.hidden) timer = setTimeout(tick, failed.value ? 5000 : interval())
  }
  /** Fetches again after any request already on its way, so the result includes a mutation just made. */
  async function reload() {
    await inflight
    await tick()
  }

  const onVisible = () => !document.hidden && void tick()
  document.addEventListener('visibilitychange', onVisible)
  onScopeDispose(() => {
    alive = false
    clearTimeout(timer)
    document.removeEventListener('visibilitychange', onVisible)
  })
  void tick()
  return { loaded, failed, reload }
}
