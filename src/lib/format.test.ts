import { expect, it } from 'vitest'
import { bytes, date, dateFormats, duration, elapsed, percent, ratio } from './format'
import { ui } from './ui-prefs'

it('formats transfer values', () => {
  expect(bytes(0)).toBe('0 B')
  expect(bytes(1536)).toBe('1.5 KiB')
  expect(bytes(-1)).toBe('–')
  expect(percent(0.9999)).toBe('99.9%')
  expect(percent(1)).toBe('100%')
  expect(duration(8640000)).toBe('∞')
  expect(elapsed(8640000)).toBe('100d 0h')
  expect(duration(90061)).toBe('1d 1h')
  expect(ratio(-1)).toBe('∞')
})

it('writes dates in every stock format', () => {
  const at = new Date(2026, 2, 4, 0, 5, 6).getTime() / 1000
  const written = Object.keys(dateFormats).map((format) => {
    ui.dateFormat = format
    return date(at).replace(/\s/g, ' ')
  })
  ui.dateFormat = 'auto'
  expect(written).toEqual([
    '03/04/2026, 12:05:06 AM', '03/04/2026, 00:05:06', '04/03/2026, 00:05:06', '2026-03-04 00:05:06',
    '2026/03/04 00:05:06', '04.03.2026, 00:05:06', 'Mar 04, 2026, 12:05:06 AM', '04 Mar 2026, 00:05:06',
  ])
  expect(date(0)).toBe('–')
})
