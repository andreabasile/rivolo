import { expect, it } from 'vitest'
import { linePath, niceMax } from './speed-history'

it('scales to a round maximum', () => {
  expect(niceMax(0)).toBe(1024)
  expect(niceMax(3.7 * 1024 ** 2)).toBe(5 * 1024 ** 2)
  expect(niceMax(1010 * 1024)).toBe(1024 ** 2)
})

it('breaks the line over a gap', () => {
  const at = (s: number, down: number) => ({ at: s * 1000, down, up: 0 })
  expect(linePath([at(0, 0), at(2, 50), at(60, 100)], 'down', 60_000, 60_000, 100)).toBe('M0.00 100.00L3.33 50.00M100.00 0.00')
})
