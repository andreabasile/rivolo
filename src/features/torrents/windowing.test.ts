import { expect, it } from 'vitest'
import { rowAt } from './windowing'

it('finds the row at a scroll offset', () => {
  const offsets = [0, 60, 150, 210]
  expect([-5, 0, 59, 60, 149, 150, 999].map((y) => rowAt(offsets, y))).toEqual([0, 0, 0, 1, 1, 2, 3])
})
