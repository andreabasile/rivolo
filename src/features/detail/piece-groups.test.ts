import { expect, it } from 'vitest'
import { groupPieces } from './piece-groups'

it('groups piece states and availability', () => {
  expect(groupPieces([2, 2, 1, 0], 2, 'state')).toEqual([{ level: 1, active: false }, { level: 0, active: true }])
  expect(groupPieces([0, 4, 2], 10, 'availability').map((g) => g.level)).toEqual([0, 1, 0.5])
  const many = groupPieces(Array(1000).fill(2), 7, 'state')
  expect(many).toHaveLength(7)
  expect(many.every((g) => g.level === 1)).toBe(true)
})
