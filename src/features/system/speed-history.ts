import { shallowRef, watch } from 'vue'
import { store } from '@/lib/sync'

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

/** Axis top: the next 1, 2, 5, 10, 20, 50, 100, 200 or 500 KiB, MiB... at or above the peak. */
export function axisMax(peak: number): number {
  let unit = 1024
  while (peak > 500 * unit) unit *= 1024
  return ([1, 2, 5, 10, 20, 50, 100, 200, 500].find((n) => n * unit >= peak) ?? 500) * unit
}

/** SVG path in a width x height box ending at `now`. The line breaks where samples are missing for `gap` ms. */
export function linePath(list: Sample[], key: 'down' | 'up', now: number, max: number, width: number, height: number, gap: number): string {
  return list.map((s, i) => {
    const start = i === 0 || s.at - list[i - 1]!.at > gap
    const x = width * (1 - (now - s.at) / WINDOW)
    return `${start ? 'M' : 'L'}${x.toFixed(1)} ${(height * (1 - s[key] / max)).toFixed(1)}`
  }).join('')
}
