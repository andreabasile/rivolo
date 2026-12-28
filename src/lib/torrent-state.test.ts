import { expect, it } from 'vitest'
import { matchesStatus, tone } from './torrent-state'

it('matches the stock WebUI filters', () => {
  const idle = { state: 'stalledDL', dlspeed: 0, upspeed: 0 } as const
  expect(matchesStatus(idle, 'downloading')).toBe(true)
  expect(matchesStatus(idle, 'inactive')).toBe(true)
  expect(matchesStatus(idle, 'completed')).toBe(false)
  expect(matchesStatus({ ...idle, state: 'stoppedUP' }, 'completed')).toBe(true)
  expect(matchesStatus({ ...idle, state: 'missingFiles' }, 'errored')).toBe(true)
  expect(tone('stoppedUP')).toBe('done')
})
