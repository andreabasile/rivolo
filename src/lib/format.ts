import { lang } from './i18n'
import { ui } from './ui-prefs'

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

/** Time already spent, always finite. */
export function elapsed(seconds: number): string {
  const d = Math.floor(seconds / 86400), h = Math.floor(seconds / 3600) % 24, m = Math.floor(seconds / 60) % 60
  const day = lang.value === 'it' ? 'g' : 'd'
  if (d) return `${number(d)}${day} ${h}h`
  if (h) return `${h}h ${m}m`
  if (m) return `${m}m`
  return `${Math.max(0, Math.floor(seconds))}s`
}

/** Time left. qBittorrent sends 8640000 for "unknown". */
export const duration = (seconds: number) => (seconds >= 0 && seconds < 8640000 ? elapsed(seconds) : '∞')

/** The stock WebUI's date formats: locale, month style, 12-hour clock. */
export const dateFormats: Record<string, [locale: string, month: '2-digit' | 'short', hour12: boolean]> = {
  'MM/dd/yyyy, h:mm:ss AM/PM': ['en-US', '2-digit', true],
  'MM/dd/yyyy, HH:mm:ss': ['en-US', '2-digit', false],
  'dd/MM/yyyy, HH:mm:ss': ['en-GB', '2-digit', false],
  'yyyy-MM-dd HH:mm:ss': ['sv-SE', '2-digit', false],
  'yyyy/MM/dd HH:mm:ss': ['ja-JP', '2-digit', false],
  'dd.MM.yyyy, HH:mm:ss': ['en-GB', '2-digit', false],
  'MMM dd, yyyy, h:mm:ss AM/PM': ['en-US', 'short', true],
  'dd MMM yyyy, HH:mm:ss': ['en-GB', 'short', false],
}

export function date(unix: number): string {
  if (!(unix > 0)) return '–'
  const at = new Date(unix * 1000)
  const format = dateFormats[ui.dateFormat]
  if (!format) return at.toLocaleString(lang.value, { dateStyle: 'medium', timeStyle: 'short' })
  const [locale, month, hour12] = format
  const text = at.toLocaleString(locale, {
    year: 'numeric', month, day: '2-digit', hour: hour12 ? 'numeric' : '2-digit', minute: '2-digit', second: '2-digit', hourCycle: hour12 ? 'h12' : 'h23',
  })
  return ui.dateFormat.includes('.') ? text.replaceAll('/', '.') : text
}

export const ratio = (r: number) => (r < 0 ? '∞' : number(r, 2))

/** Highest speed limit qBittorrent stores: a signed 32-bit number of bytes. */
export const MAX_KIB = 2097151
