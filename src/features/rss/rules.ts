import { ref } from 'vue'
import { get, post } from '@/lib/api'

/** AddTorrentParams as serialised by qBittorrent 5.3; null means "use the global setting". */
export interface TorrentParams {
  category: string; tags: string[]; save_path: string; use_auto_tmm: boolean | null
  use_download_path: boolean | null; download_path: string
  stopped: boolean | null; add_to_top_of_queue: boolean | null; operating_mode: 'AutoManaged' | 'Forced'
  stop_condition: 'None' | 'MetadataReceived' | 'FilesChecked' | null
  content_layout: 'Original' | 'Subfolder' | 'NoSubfolder' | null
  seed_mode: boolean
  /** bytes/s, -1 = not set */
  upload_limit: number; download_limit: number
  /** -2 = global, -1 = no limit */
  ratio_limit: number; seeding_time_limit: number; inactive_seeding_time_limit: number
  share_limits_mode: 'Default' | 'MatchAny' | 'MatchAll'
  share_limit_action: 'Default' | 'Stop' | 'Remove' | 'RemoveWithContent' | 'EnableSuperSeeding'
}
export interface Rule {
  enabled: boolean; priority: number; useRegex: boolean; mustContain: string; mustNotContain: string
  episodeFilter: string; smartFilter: boolean; ignoreDays: number; affectedFeeds: string[]
  lastMatch: string; previouslyMatchedEpisodes: string[]
  torrentParams: TorrentParams
}

// Optional values are left out of the server's JSON when they are not set.
const unset = { use_auto_tmm: null, use_download_path: null, stopped: null, add_to_top_of_queue: null, stop_condition: null, content_layout: null }

/** Editable copy of a rule. */
export function toForm(rule: Rule): Rule {
  const copy: Rule = JSON.parse(JSON.stringify(rule))
  return { ...copy, torrentParams: { ...unset, ...copy.torrentParams } }
}

function changes<T extends object>(before: T, after: T): Partial<T> {
  return Object.fromEntries(Object.entries(after).filter(([key, value]) =>
    JSON.stringify(value) !== JSON.stringify(before[key as keyof T]))) as Partial<T>
}
/** Number of edited fields. */
export const countChanges = ({ torrentParams: before, ...rule }: Rule, { torrentParams: after, ...edited }: Rule) =>
  Object.keys(changes(rule, edited as typeof rule)).length + Object.keys(changes(before, after)).length

/** Applies only what was edited, so fields matched or changed meanwhile, or not shown, survive. */
export const merge = (current: Rule, before: Rule, after: Rule): Rule => ({
  ...current,
  ...changes(before, after),
  torrentParams: { ...current.torrentParams, ...changes(before.torrentParams, after.torrentParams) },
})

/** Same test as qBittorrent, which silently matches nothing when the filter is malformed. */
export const isEpisodeFilter = (text: string) => !text || (/^\d{1,4}x.*;$/i.test(text) && Number.parseInt(text, 10) > 0)

export const rules = ref<Record<string, Rule>>({})
export const rulesStatus = ref<'loading' | 'ready' | 'error'>('loading')

export async function loadRules() {
  try {
    rules.value = await get<Record<string, Rule>>('rss/rules')
    rulesStatus.value = 'ready'
  } catch (e) {
    if (rulesStatus.value === 'loading') rulesStatus.value = 'error'
    throw e
  }
}

const setRule = (name: string, rule: Partial<Rule>) =>
  post('rss/setRule', { ruleName: name, ruleDef: JSON.stringify(rule) })

/** Creates a rule with qBittorrent's defaults. The caller checks that the name is free. */
export const createRule = (name: string) => setRule(name, {})

/** Reads the rule again before writing. Returns false when it no longer exists. */
export async function updateRule(name: string, edit: (current: Rule) => Rule) {
  await loadRules()
  const current = rules.value[name]
  if (!current) return false
  await setRule(name, edit(current))
  await loadRules()
  return true
}

/** Same moment, one second away. An unknown date becomes 1970, which blocks nothing. */
export function nudge(lastMatch: string) {
  const time = Date.parse(lastMatch) || 0
  return new Date(time + 1000).toUTCString().replace('GMT', '+0000')
}

/**
 * qBittorrent 5.3 ignores an update that only changes the episode list, so the last match moves by
 * a second too. One write: the rule is either cleared or untouched, never left half changed.
 */
export const clearEpisodes = (name: string) =>
  updateRule(name, (rule) => ({ ...rule, previouslyMatchedEpisodes: [], lastMatch: nudge(rule.lastMatch) }))
