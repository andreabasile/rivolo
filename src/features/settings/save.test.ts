import { beforeEach, expect, it, vi } from 'vitest'
import { appPrefs, type AppPrefs } from '@/lib/app-prefs'
import { change, discard, draft } from './draft'
import { payload, save } from './save'

let server: AppPrefs
let writes: AppPrefs[]
/** Runs while the write is in flight. */
let during: () => void
let fail: 'none' | 'write' | 'read'

beforeEach(() => {
  server = { dht: true, pex: true, app_instance_name: '', scan_dirs: { '/a': '/x', '/b': 1 } }
  writes = []
  during = () => {}
  fail = 'none'
  discard()
  appPrefs.value = structuredClone(server)
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit = {}) => {
    if (init.method !== 'POST') {
      if (fail === 'read') throw new TypeError('network')
      return new Response(JSON.stringify(server), { headers: { 'content-type': 'application/json' } })
    }
    during()
    if (fail === 'write') throw new TypeError('network')
    const sent = JSON.parse((init.body as URLSearchParams).get('json')!)
    writes.push(sent)
    Object.assign(server, sent)
    return new Response('')
  })
})

it('keeps what was edited while the save was running', async () => {
  change('dht', false)
  change('app_instance_name', 'one')
  during = () => {
    change('app_instance_name', 'one two')
    change('pex', false)
  }
  expect(await save(payload())).toEqual({ kind: 'saved' })
  expect(draft).toEqual({ app_instance_name: 'one two', pex: false })
})

it('keeps an edit back to the old value made while the save was running', async () => {
  change('dht', false)
  during = () => change('dht', true)
  await save(payload())
  expect(server.dht).toBe(false)
  expect(draft).toEqual({ dht: true })
})

it('keeps the draft when the save is interrupted, so it can be repeated', async () => {
  change('dht', false)
  for (fail of ['write', 'read'] as const) {
    expect((await save(payload())).kind).toBe('failed')
    expect(draft).toEqual({ dht: false })
  }
  fail = 'none'
  expect(await save(payload())).toEqual({ kind: 'saved' })
  expect(draft).toEqual({})
})

it('changes monitored folders in one write that never leaves a folder out', async () => {
  change('scan_dirs', { '/a': 1, '/b': 1 })
  await save(payload())
  expect(writes).toEqual([{ scan_dirs: { '/a': '', '/b': 1 } }])
})
