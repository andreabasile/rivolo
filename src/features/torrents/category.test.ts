import { isValidCategory } from '@/lib/labels'
import { expect, it } from 'vitest'
import type { Category } from '@/lib/types'
import { resolveLimits } from './category'

it('accepts the names qBittorrent accepts', () => {
  for (const name of ['a', 'a/b', 'a b/c-d', 'è']) expect(isValidCategory(name)).toBe(true)
  for (const name of ['', '/', '/a', 'a/', 'a//b', 'a\\b']) expect(isValidCategory(name)).toBe(false)
})

it('inherits unset share limits from the parent, then from the preferences', () => {
  const unset = { ratio_limit: -2, seeding_time_limit: -2, inactive_seeding_time_limit: -2, share_limits_mode: 'Default', share_limit_action: 'Default' }
  const categories = { a: { ...unset, ratio_limit: 0, share_limit_action: 'Remove' }, 'a/b': { ...unset, seeding_time_limit: -1 } } as unknown as Record<string, Category>
  const prefs = { max_ratio: 2, max_seeding_time: 60, max_inactive_seeding_time: -1, max_ratio_act: 3, share_limits_mode: 'MatchAll' }
  expect(resolveLimits('a/b', categories, prefs)).toEqual({ ratio_limit: 0, seeding_time_limit: -1, inactive_seeding_time_limit: -1, share_limits_mode: 'MatchAll', share_limit_action: 'Remove' })
  expect(resolveLimits('', categories, prefs).share_limit_action).toBe('RemoveWithContent')
})
