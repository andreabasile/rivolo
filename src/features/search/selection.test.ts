import { expect, it } from 'vitest'
import { pick } from './selection'

const order = [5, 3, 9, 1]
it('toggles one row', () => {
  expect([...pick(order, new Set([5]), 9, 'toggle')]).toEqual([5, 9])
  expect([...pick(order, new Set([5]), 5, 'toggle')]).toEqual([])
})
it('selects a range in screen order, both ways', () => {
  expect([...pick(order, new Set(), 1, 'range', 3)]).toEqual([3, 9, 1])
  expect([...pick(order, new Set(), 5, 'range', 9)]).toEqual([5, 3, 9])
})
it('toggles when the starting row is gone', () => expect([...pick(order, new Set(), 9, 'range', 42)]).toEqual([9]))
