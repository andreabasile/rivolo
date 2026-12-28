import { lang } from './i18n'

const UNITS = ['B', 'KiB', 'MiB', 'GiB', 'TiB', 'PiB']

export const number = (n: number, digits = 0) =>
  n.toLocaleString(lang.value, { minimumFractionDigits: digits, maximumFractionDigits: digits })

export function bytes(n: number): string {
  if (!(n >= 0)) return '–'
  let i = 0
  while (n >= 1024 && i < UNITS.length - 1) {
    n /= 1024
    i++
  }
  return `${number(n, i === 0 || n >= 100 ? 0 : 1)} ${UNITS[i]}`
}
export const speed = (n: number) => `${bytes(n)}/s`

/** Rounds down, so an unfinished torrent never reads 100%. */
export const percent = (p: number) => `${number(Math.floor(p * 1000) / 10, p >= 1 ? 0 : 1)}%`

/** qBittorrent sends 8640000 for "unknown". */
export function duration(seconds: number): string {
  if (!(seconds >= 0) || seconds >= 8640000) return '∞'
  const d = Math.floor(seconds / 86400), h = Math.floor(seconds / 3600) % 24, m = Math.floor(seconds / 60) % 60
  const day = lang.value === 'it' ? 'g' : 'd'
  if (d) return `${d}${day} ${h}h`
  if (h) return `${h}h ${m}m`
  if (m) return `${m}m`
  return `${Math.floor(seconds)}s`
}

export const date = (unix: number) =>
  unix > 0 ? new Date(unix * 1000).toLocaleString(lang.value, { dateStyle: 'medium', timeStyle: 'short' }) : '–'

export const ratio = (r: number) => (r < 0 ? '∞' : number(r, 2))
