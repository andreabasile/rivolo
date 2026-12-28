import { expect, it } from 'vitest'
import { countChanges, isEpisodeFilter, merge, toForm, type Rule } from './rules'

const rule = {
  enabled: true, priority: 3, mustContain: 'a', lastMatch: '', previouslyMatchedEpisodes: ['1x1'], affectedFeeds: ['http://gone'],
  torrentParams: { category: 'films', ssl_certificate: 'PEM', upload_limit: -1, tags: ['x'] },
} as unknown as Rule

it('writes only what was edited', () => {
  const before = toForm(rule), after = toForm(rule)
  expect(countChanges(before, after)).toBe(0)
  after.mustContain = 'b'
  after.torrentParams.tags.push('y')
  after.torrentParams.stopped = true
  expect(countChanges(before, after)).toBe(3)
  // The rule matched another episode and was disabled while the editor was open.
  const current = { ...rule, enabled: false, previouslyMatchedEpisodes: ['1x1', '1x2'], unknownField: 1 } as Rule
  expect(merge(current, before, after)).toEqual({
    ...current, mustContain: 'b',
    torrentParams: { category: 'films', ssl_certificate: 'PEM', upload_limit: -1, tags: ['x', 'y'], stopped: true },
  })
})

it('checks episode filters like qBittorrent', () => {
  for (const ok of ['', '1x2;', '01x2;8-15;5;30-;', '1X25-;']) expect(isEpisodeFilter(ok)).toBe(true)
  for (const bad of ['1x2', 'x2;', '0x1;', 's1e1;', '12345x1;']) expect(isEpisodeFilter(bad)).toBe(false)
})
