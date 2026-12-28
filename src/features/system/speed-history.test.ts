import { expect, it } from 'vitest'
import { append, axisMax, linePath, WINDOW } from './speed-history'

it('rounds the axis up to a readable value', () => {
  expect(axisMax(0)).toBe(1024)
  expect(axisMax(3 * 1024)).toBe(5 * 1024)
  expect(axisMax(500 * 1024)).toBe(500 * 1024)
  expect(axisMax(501 * 1024)).toBe(1024 ** 2)
})

it('keeps one window of samples and breaks the line on gaps', () => {
  const at = (n: number) => ({ at: n, down: 50, up: 0 })
  expect(append([at(0), at(10)], at(WINDOW + 5))).toEqual([at(10), at(WINDOW + 5)])
  const now = WINDOW
  expect(linePath([at(0), at(1000), at(WINDOW)], 'down', now, 100, 300, 100, 5000)).toBe('M0.0 50.0L1.0 50.0M300.0 50.0')
})
