import { ref, watchEffect } from 'vue'
import { ui } from './ui-prefs'

export type Lang = 'en' | 'it'
type Messages = Record<string, string>

const areas = import.meta.glob<{ default: { en: Messages; it: Messages } }>('../locales/*.ts', { eager: true })
const dict: Record<Lang, Messages> = { en: {}, it: {} }
for (const [file, mod] of Object.entries(areas)) {
  const area = file.split('/').pop()!.replace('.ts', '')
  for (const lang of ['en', 'it'] as const)
    for (const [key, text] of Object.entries(mod.default[lang])) dict[lang][`${area}.${key}`] = text
}

export const lang = ref<Lang>('en')
if (typeof document !== 'undefined')
  watchEffect(() => {
    lang.value = ui.lang === 'auto' ? (navigator.language.startsWith('it') ? 'it' : 'en') : ui.lang
    document.documentElement.lang = lang.value
  })

/** Looks up "area.key"; { n: 2 } replaces {n}. With "one | many" text, n picks the form. */
export function t(key: string, params: Record<string, string | number> = {}): string {
  let text = dict[lang.value][key] ?? dict.en[key] ?? key
  if ('n' in params && text.includes(' | ')) text = text.split(' | ')[Number(params.n) === 1 ? 0 : 1]!
  return text.replace(/\{(\w+)\}/g, (all, name) => String(params[name] ?? all))
}
