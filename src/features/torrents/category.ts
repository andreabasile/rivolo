import type { AppPrefs } from '@/lib/app-prefs'
import type { Category } from '@/lib/types'

export const DEFAULT = -2
export const UNLIMITED = -1
export const limitKeys = ['ratio_limit', 'seeding_time_limit', 'inactive_seeding_time_limit'] as const
export const modes = ['MatchAny', 'MatchAll'] as const
export const limitActions = ['Stop', 'Remove', 'RemoveWithContent', 'EnableSuperSeeding'] as const

export type Limits = Pick<Category, (typeof limitKeys)[number] | 'share_limits_mode' | 'share_limit_action'>

/** Same rule as Session::isValidCategoryName: no backslash, no leading, trailing or double slash. */
export const isValidCategory = (name: string) => /^[^\\/]+(\/[^\\/]+)*$/.test(name)

export const parentCategory = (name: string) => name.slice(0, Math.max(0, name.lastIndexOf('/')))

/** What a category's unset limits resolve to: its ancestors first, then the global preferences. */
export function resolveLimits(name: string, categories: Record<string, Category>, prefs: AppPrefs): Limits {
  if (!name)
    return {
      ratio_limit: prefs.max_ratio ?? UNLIMITED,
      seeding_time_limit: prefs.max_seeding_time ?? UNLIMITED,
      inactive_seeding_time_limit: prefs.max_inactive_seeding_time ?? UNLIMITED,
      share_limits_mode: prefs.share_limits_mode ?? 'MatchAny',
      // app/preferences reports the action as the raw enum value.
      share_limit_action: ['Stop', 'Remove', 'EnableSuperSeeding', 'RemoveWithContent'][Number(prefs.max_ratio_act)] ?? 'Stop',
    }
  const up = resolveLimits(parentCategory(name), categories, prefs)
  const own = categories[name]
  if (!own) return up
  const limit = (value: number | undefined, inherited: number) => (value == null || value === DEFAULT ? inherited : value)
  const choice = (value: string | undefined, inherited: string) => (!value || value === 'Default' ? inherited : value)
  return {
    ratio_limit: limit(own.ratio_limit, up.ratio_limit),
    seeding_time_limit: limit(own.seeding_time_limit, up.seeding_time_limit),
    inactive_seeding_time_limit: limit(own.inactive_seeding_time_limit, up.inactive_seeding_time_limit),
    share_limits_mode: choice(own.share_limits_mode, up.share_limits_mode),
    share_limit_action: choice(own.share_limit_action, up.share_limit_action),
  }
}
