import { ref, watch } from 'vue'
import { store } from '@/lib/sync'

export interface Sample { at: number; down: number; up: number }
const KEEP = 5 * 60_000
/** A longer silence (hidden page, lost connection) breaks the line instead of drawing a slope. */
const GAP = 15_000

/** Speeds of one torrent, sampled at every sync. */
export function useSpeedHistory(hash: () => string) {
  const samples = ref<Sample[]>([])
  watch(hash, () => (samples.value = []))
  watch([() => store.rid, hash], () => {
    const torrent = store.torrents[hash()]
    if (!torrent) return
    const at = Date.now()
    samples.value = [...samples.value.filter((s) => at - s.at < KEEP), { at, down: torrent.dlspeed, up: torrent.upspeed }]
  }, { immediate: true })
  return samples
}

/** Next 1, 2 or 5 times a power of ten, in KiB, MiB or GiB. */
export function niceMax(value: number): number {
  let unit = 1024
  while (value > unit * 1000) unit *= 1024
  for (const step of [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000]) if (value <= step * unit) return step * unit
  return value
}

/** SVG path in a 100 x 100 box, newest sample at the right edge. */
export function linePath(samples: Sample[], key: 'down' | 'up', now: number, span: number, max: number): string {
  return samples.map((s, i) => {
    const joined = i > 0 && s.at - samples[i - 1]!.at < GAP
    const x = 100 - ((now - s.at) / span) * 100
    return `${joined ? 'L' : 'M'}${x.toFixed(2)} ${(100 - (s[key] / max) * 100).toFixed(2)}`
  }).join('')
}
