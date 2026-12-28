import { expect, it } from 'vitest'
import { fromField, MAX_KIB, toField } from './limits'

it('converts limits between bytes and KiB fields', () => {
  expect(toField(0)).toBe('')
  expect(toField(10240)).toBe('10')
  expect(toField(100)).toBe('1')
  expect(fromField('')).toBe(0)
  expect(fromField(' 10 ')).toBe(10240)
  expect(fromField(String(MAX_KIB))).toBeLessThan(2 ** 31)
  for (const bad of ['-1', '1.5', 'x', String(MAX_KIB + 1)]) expect(fromField(bad)).toBeNull()
})
