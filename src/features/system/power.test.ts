import { expect, it } from 'vitest'
import { nextPower } from './power'

it('tells stopping, off and restarted apart', () => {
  expect(nextPower('stopping', 10, { launch: 10 })).toBe('stopping')
  expect(nextPower('stopping', 10, { status: 0 })).toBe('off')
  expect(nextPower('stopping', 10, { status: 502 })).toBe('off')
  expect(nextPower('stopping', 10, { status: 403 })).toBe('back')
  expect(nextPower('stopping', 10, { launch: 20 })).toBe('back')
  expect(nextPower('off', 10, { launch: 20 })).toBe('back')
})
