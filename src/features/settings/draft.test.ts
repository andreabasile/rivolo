import { expect, it } from 'vitest'
import inventory from '../../../scripts/inventory.json'
import settings from '@/locales/settings'
import { blockedBy, buildPayload, matches, notAccepted, problems, risks, validate, watchedPayload } from './draft'
import { byKey, entries, sections, atLeast } from './schema'

const reader = (values: Record<string, any>) => (key: string) => values[key]

it('covers every writable preference, once', () => {
  const derived = ['max_ratio_enabled', 'max_seeding_time_enabled', 'max_inactive_seeding_time_enabled', 'random_port']
  const keys = entries.flatMap((entry) => [entry.key, ...(entry.minutes ? [entry.minutes] : [])])
  expect(new Set(keys).size).toBe(keys.length)
  expect(inventory.preferences.filter((key) => !keys.includes(key) && !derived.includes(key))).toEqual([])
})

it('has a message for every label, hint and option', () => {
  const wanted = [
    ...sections.flatMap((section) => [`sec_${section.id}`, `sec_${section.id}_hint`, ...section.groups.map((group) => group.title)]),
    ...entries.flatMap((entry) => [entry.key, entry.hint && `${entry.key}_hint`, entry.empty, entry.link?.label, ...(entry.options ?? []).map((option) => !option.raw && option.label)]),
  ].filter(Boolean) as string[]
  expect(wanted.filter((key) => !(key in settings.en))).toEqual([])
})

it('validates numbers by range, unit and special value', () => {
  expect(validate(byKey.listen_port!, 0)).toBeNull()
  expect(validate(byKey.listen_port!, 70000)?.message).toBe('errRange')
  expect(validate(byKey.dl_limit!, 1536)).toBeNull()
  expect(validate(byKey.max_connec!, NaN)?.message).toBe('errNumber')
  expect(validate(byKey.max_ratio!, 1.5)).toBeNull()
  expect(validate(byKey.web_ui_password!, '12345')?.message).toBe('errPassword')
  expect(validate(byKey.scan_dirs!, { watch: 1 })?.message).toBe('errFolder')
  expect(validate(byKey.scan_dirs!, { '/watch': '' })?.message).toBe('errFolderTarget')
})

it('follows dependencies up the chain', () => {
  const off = reader({ proxy_type: 'SOCKS4', proxy_auth_enabled: true })
  expect(blockedBy(byKey.proxy_username!, off, byKey)?.key).toBe('proxy_type')
  expect(blockedBy(byKey.proxy_username!, reader({ proxy_type: 'HTTP', proxy_auth_enabled: true }), byKey)).toBeNull()
})

it('asks for the fields that an edit has just made necessary', () => {
  const values = { use_https: true, web_ui_https_cert_path: '', web_ui_https_key_path: '/key.pem' }
  expect(problems(entries, { use_https: true }, reader(values), byKey).map((entry) => entry.key)).toEqual(['web_ui_https_cert_path'])
  expect(problems(entries, { dht: true }, reader({ ...values, dht: true }), byKey)).toEqual([])
})

it('sends coupled keys together and drops invalid numbers', () => {
  const values = { schedule_from_hour: 9, schedule_from_min: 30, max_ratio: -1, max_connec: NaN }
  expect(buildPayload({ schedule_from_hour: 9, max_ratio: -1, max_connec: NaN }, reader(values), byKey))
    .toEqual({ schedule_from_hour: 9, schedule_from_min: 30, max_ratio: -1, max_ratio_enabled: false })
  expect(buildPayload({ web_ui_https_cert_path: '' }, reader({}), byKey)).toEqual({ web_ui_https_cert_path: '' })
  expect(buildPayload({ listen_port: 0 }, reader({}), byKey)).toEqual({ listen_port: 0, random_port: true })
})

it('gives an existing monitored folder the default location in a form the API applies', () => {
  expect(watchedPayload({ '/a': '/x', '/b': 1, '/c': 0 }, { '/a': 1, '/b': 1, '/c': 1, '/new': 1, '/d': '/y' }))
    .toEqual({ '/a': '', '/b': 1, '/c': '', '/new': 1, '/d': '/y' })
})

it('reports only real differences after saving', () => {
  const sent = { save_path: '/downloads/', banned_IPs: '9.9.9.9\n1.1.1.1', dl_limit: 1536, web_ui_password: 'secret1' }
  expect(notAccepted(sent, { save_path: '/downloads', banned_IPs: '1.1.1.1\n9.9.9.9', dl_limit: 1024 })).toEqual(['dl_limit'])
})

it('warns about changes that can lock the user out', () => {
  const codes = (sent: object, before = {}) => risks(sent, before).map((risk) => risk.message)
  expect(codes({ web_ui_port: 9090, use_https: true })).toEqual(['risk_port', 'risk_httpsOn'])
  expect(codes({ alternative_webui_enabled: false })).toEqual(['risk_altOff'])
  expect(codes({ web_ui_domain_list: 'a' })).toEqual([])
  expect(codes({ web_ui_domain_list: 'a' }, { web_ui_host_header_validation_enabled: true })).toEqual(['risk_host'])
  expect(codes({ dht: false, web_ui_address: '*' })).toEqual([])
})

it('searches without accents and in any order', () => {
  expect(matches('velocita limite', ['Limite di velocità'])).toBe(true)
  expect(matches('proxy email', ['Proxy host'])).toBe(false)
})

it('compares versions', () => {
  expect(atLeast('2.1.3.0', '2.0.13')).toBe(true)
  expect(atLeast('1.2.19', '2')).toBe(false)
})
