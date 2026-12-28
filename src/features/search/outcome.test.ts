import { expect, it } from 'vitest'
import { tally } from './outcome'
import type { SearchResult } from './results'

const items = (...urls: string[]) => urls.map((fileUrl) => ({ fileUrl }) as SearchResult)
const warn = (message: string) => ({ id: 1, type: 4, message })
const info = (message: string) => ({ id: 1, type: 1, message })
const none = new Set<string>()

it('waits until every download has an answer', () =>
  expect(tally(items('https://a/1', 'https://a/2'), [], 1, none)).toMatchObject({ added: 1, failed: 1, open: 1 }))

it('ties log lines to links, without mixing up similar ones', () =>
  expect(tally(items('https://a/1', 'https://a/12'), [warn('Error. Engine: "x". URL: "https://a/12". Error: "Traceback File "/usr/x""')], 1, none))
    .toMatchObject({ added: 1, failed: 1, open: 0, failedUrls: ['https://a/12'] }))

it('counts unusable and known files returned by a plugin', () =>
  expect(tally(items('https://a/1', 'https://a/2'), [
    warn('Failed to add torrent. Source: "/tmp/tmpx". Reason: "bad"'),
    info('Duplicate. Source: /tmp/tmpy.torrent. Existing torrent: "z". Hash: 1.'),
    warn('Port forwarding failed. Protocol: UPnP. Local address: "172.17.0.7".'),
  ], 0, none)).toMatchObject({ added: 0, duplicates: 1, failed: 1, open: 0, failedUrls: [] }))

it('recognises known magnets and refused requests', () =>
  expect(tally(items('magnet:?a', 'https://a/1'), [info('Duplicate. Source: magnet:?a. Existing torrent: "z".')], 0, new Set(['https://a/1'])))
    .toMatchObject({ duplicates: 1, failed: 1, open: 0 }))

it('does not report a failure when a noisy plugin still delivered', () =>
  expect(tally(items('https://a/1'), [warn('Error. URL: "https://a/1". Error: "deprecated"')], 1, none)).toMatchObject({ added: 1, failed: 0 }))
