// Fails when a qBittorrent endpoint or preference is not used by the UI, or a t('area.key') does not exist.
// inventory.json is extracted from the qBittorrent source; exempt entries carry a reason.
import { readFileSync, readdirSync } from 'node:fs'

const inventory = JSON.parse(readFileSync(new URL('./inventory.json', import.meta.url), 'utf8'))
const exempt = JSON.parse(readFileSync(new URL('./exempt.json', import.meta.url), 'utf8'))
const files = readdirSync('src', { recursive: true }).filter((f) => /\.(ts|vue)$/.test(f) && !f.endsWith('.test.ts'))
const source = files.map((f) => readFileSync(`src/${f}`, 'utf8')).join('\n')

const quoted = (s) => ["'", '"', '`'].some((q) => source.includes(q + s + q))
const usesPref = (p) => quoted(p) || new RegExp(`\\b${p}\\b\\s*:|\\.${p}\\b`).test(source)
const missing = {
  endpoints: inventory.endpoints.filter((e) => !quoted(e) && !exempt[e]),
  preferences: inventory.preferences.filter((p) => !usesPref(p) && !exempt[p]),
  messages: [],
}
const keys = new Set(files.filter((f) => f.startsWith('locales/')).flatMap((f) => {
  const area = f.slice(8, -3)
  return [...readFileSync(`src/${f}`, 'utf8').matchAll(/(?:^|[{,\s])['"]?([\w-]+)['"]?\s*:\s*['"`]/gm)].map((m) => `${area}.${m[1]}`)
}))
missing.messages = [...new Set([...source.matchAll(/\bt\(\s*'([\w-]+\.[\w-]+)'/g)].map((m) => m[1]))].filter((k) => !keys.has(k))

for (const [kind, list] of Object.entries(missing)) console.log(`${kind}: ${list.length} missing${list.length ? '\n  ' + list.join('\n  ') : ''}`)
process.exit(Object.values(missing).some((l) => l.length) ? 1 : 0)
