import { shallowRef, watch } from 'vue'
import { store } from './sync'

export interface Sample { at: number; down: number; up: number }

export const WINDOW = 5 * 60_000
/** Global speeds of the last five minutes, newest last. */
export const history = shallowRef<Sample[]>([])

export const append = (list: Sample[], sample: Sample) => [...list.filter((s) => s.at > sample.at - WINDOW), sample]

/** Records every sync from now on, so the chart already has a past when it is opened. */
export const recordSpeeds = () =>
  watch(() => store.rid, (rid) => {
    if (rid) history.value = append(history.value, { at: Date.now(), down: store.server.dl_info_speed, up: store.server.up_info_speed })
  })

/** Speeds of one torrent since its page was opened. */
export function useTorrentSpeeds(hash: () => string) {
  const samples = shallowRef<Sample[]>([])
  watch([hash, () => store.rid], ([now], [before]) => {
    const torrent = store.torrents[now]
    const past = now === before ? samples.value : []
    samples.value = torrent ? append(past, { at: Date.now(), down: torrent.dlspeed, up: torrent.upspeed }) : past
  }, { immediate: true })
  return samples
}

/** Axis top: the next 1, 2, 5, 10, 20, 50, 100, 200 or 500 KiB, MiB... at or above the peak. */
export function axisMax(peak: number): number {
  let unit = 1024
  while (peak > 500 * unit) unit *= 1024
  return ([1, 2, 5, 10, 20, 50, 100, 200, 500].find((n) => n * unit >= peak) ?? 500) * unit
}

/** Time shown: at least a minute, growing with the samples up to the whole window. */
export const span = (list: Sample[], now: number) => Math.min(WINDOW, Math.max(60_000, now - (list[0]?.at ?? now)))

/** SVG path in a width x height box covering `time` ms up to `now`. The line breaks where samples are missing for `gap` ms. */
export function linePath(list: Sample[], key: 'down' | 'up', now: number, time: number, max: number, width: number, height: number, gap: number): string {
  return list.map((s, i) => {
    const start = i === 0 || s.at - list[i - 1]!.at > gap
    const x = width * (1 - (now - s.at) / time)
    return `${start ? 'M' : 'L'}${x.toFixed(1)} ${(height * (1 - s[key] / max)).toFixed(1)}`
  }).join('')
}
