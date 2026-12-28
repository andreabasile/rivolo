import { download, post } from '@/lib/api'
import { ask, attempt, toast } from '@/lib/feedback'
import { t } from '@/lib/i18n'
import { clearEpisodes, createRule, loadRules, rules } from './rules'

/** Asks for a free name: qBittorrent overwrites or silently ignores duplicates. */
async function askName(title: string, confirm: string, value = '', text?: string, except?: string): Promise<string | null> {
  const answer = await ask({ title, text, confirm, input: { label: t('rss.newRuleName'), value } })
  const name = answer?.value.trim()
  if (!name || name === except) return null
  if (!(name in rules.value)) return name
  toast(t('rss.nameTaken'), { error: true })
  return askName(title, confirm, name, text, except)
}

const run = (action: () => Promise<unknown>, success?: string) => attempt(async () => {
  await action()
  await loadRules()
}, success)

/** Each returns the name of the rule to open, or null when nothing was done. */
export async function newRule() {
  const name = await askName(t('rss.newRule'), t('rss.create'))
  return name && await run(() => createRule(name)) ? name : null
}
export async function renameRule(rule: string) {
  const name = await askName(t('rss.renameRule'), t('common.rename'), rule, undefined, rule)
  return name && await run(() => post('rss/renameRule', { ruleName: rule, newRuleName: name })) ? name : null
}
export async function cloneRule(rule: string) {
  const name = await askName(t('rss.cloneRule'), t('rss.clone'), t('rss.copyOf', { name: rule }), t('rss.cloneText'))
  return name && await run(() => post('rss/cloneRule', { sourceName: rule, cloneName: name })) ? name : null
}
export async function removeRule(rule: string) {
  const answer = await ask({ title: t('rss.removeRule', { name: rule }), text: t('rss.removeRuleText'), confirm: t('common.remove'), danger: true })
  return !!answer && run(() => post('rss/removeRule', { ruleName: rule }), t('rss.removed'))
}
export async function forgetEpisodes(rule: string) {
  const n = rules.value[rule]?.previouslyMatchedEpisodes.length ?? 0
  const answer = await ask({ title: t('rss.clearEpisodes'), text: t('rss.clearEpisodesText', { n }), confirm: t('rss.clear'), danger: true })
  return !!answer && attempt(async () => {
    if (await clearEpisodes(rule)) toast(t('rss.cleared'))
    else toast(t('rss.ruleGone'), { error: true })
  })
}

export const exportRules = () => attempt(() => download('rss/exportRules', {}, 'rss-downloader-rules.json'))

export async function importRules(file: File) {
  let names: string[] = []
  try {
    names = Object.keys(JSON.parse(await file.text()) as object)
  } catch { /* reported below */ }
  if (!names.length) return toast(t('rss.importInvalid'), { error: true })
  const existing = names.filter((name) => name in rules.value)
  if (existing.length && !await ask({ title: t('rss.importReplace'), text: t('rss.importReplaceText', { names: existing.join(', ') }), confirm: t('rss.replace'), danger: true })) return
  const body = new FormData()
  body.append('rules', file)
  await run(() => post('rss/importRules', body), t('rss.imported', { n: names.length }))
}
