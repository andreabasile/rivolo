import { expect, it } from 'vitest'
import { bytes, duration, percent, ratio } from './format'

it('formats transfer values', () => {
  expect(bytes(0)).toBe('0 B')
  expect(bytes(1536)).toBe('1.5 KiB')
  expect(bytes(-1)).toBe('–')
  expect(percent(0.9999)).toBe('99.9%')
  expect(percent(1)).toBe('100%')
  expect(duration(8640000)).toBe('∞')
  expect(duration(90061)).toBe('1d 1h')
  expect(ratio(-1)).toBe('∞')
})
