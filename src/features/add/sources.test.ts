import { expect, it } from 'vitest'
import type { Torrent } from '@/lib/types'
import { addParams, defaultOptions, defaultPaths, findExisting, parseSource, sourceFromHash, splitSources } from './sources'

const HEX = 'dd8255ecdc7ca55fb0bbf81323d87062db1f6d1c'
const V2 = 'a'.repeat(64)

it('splits pasted text into sources', () => {
  expect(splitSources(` magnet:?xt=1&dn=a b\r\n\n${HEX}\n${HEX}\nhttps://x.org/a https://x.org/b`))
    .toEqual(['magnet:?xt=1&dn=a b', HEX, 'https://x.org/a', 'https://x.org/b'])
})

it('recognises what qBittorrent accepts', () => {
  expect(parseSource(`magnet:?xt=urn:btih:${HEX.toUpperCase()}&dn=Big+Buck%20Bunny`)).toMatchObject({ kind: 'magnet', name: 'Big Buck Bunny', ids: [HEX] })
  expect(parseSource(`magnet:?xt=urn:btih:${HEX}&xt=urn:btmh:1220${V2}`).ids).toEqual([HEX, V2])
  expect(parseSource('3WBFL3G4PSSV7MF37AJSHWDQMLNR63I4')).toMatchObject({ kind: 'hash', ids: [HEX] })
  expect(parseSource('https://example.org/a.torrent').kind).toBe('url')
  for (const bad of ['hello', 'magnet:?dn=x', HEX.slice(1), 'javascript:alert(1)']) expect(parseSource(bad).kind).toBe('invalid')
})

it('finds a torrent already in the list by any of its hashes', () => {
  const x = { hash: V2.slice(0, 40), infohash_v1: HEX, infohash_v2: V2 } as Torrent
  expect(findExisting([HEX], { x })).toBe(x)
  expect(findExisting([], { x })).toBeUndefined()
})

it('reads links from the URL', () => {
  const magnet = `magnet:?xt=urn:btih:${HEX}&dn=a%20b`
  expect(sourceFromHash(`#download=${encodeURIComponent(magnet)}`)).toBe(magnet)
  expect(sourceFromHash(`#/?add=${encodeURIComponent(magnet)}`)).toBe(magnet)
  expect(sourceFromHash(`#/download=${magnet}`)).toBe(magnet)
  expect(sourceFromHash('#/search')).toBeNull()
  expect(sourceFromHash('#download=')).toBeNull()
})

it('resolves default folders like qBittorrent', () => {
  const prefs = { save_path: '/data', temp_path: '/tmp/', temp_path_enabled: false, use_category_paths_in_manual_mode: false }
  const categories = {
    films: { savePath: '/films', download_path: null }, 'films/old': { savePath: '', download_path: null },
    tv: { savePath: 'series', download_path: 'part' }, 'tv/kids': { savePath: '', download_path: false },
  }
  const paths = (category: string, auto = true) => defaultPaths(category, auto, categories, prefs)
  expect(paths('films/old')).toEqual({ save: '/films/old', incomplete: '' })
  expect(paths('tv')).toEqual({ save: '/data/series', incomplete: '/tmp/part' })
  expect(paths('tv/kids')).toEqual({ save: '/data/series/kids', incomplete: '' })
  expect(paths('new')).toEqual({ save: '/data/new', incomplete: '' })
  expect(paths('tv', false)).toEqual({ save: '/data', incomplete: '/tmp/' })
})

it('builds the parameters of torrents/add', () => {
  const o = defaultOptions({ auto_tmm_enabled: false, temp_path_enabled: false, torrent_content_layout: 'Original', torrent_stop_condition: 'None', add_to_top_of_queue: false, add_stopped_enabled: true })
  expect(addParams(o, true)).toMatchObject({ stopped: true, forced: false, savepath: undefined, useDownloadPath: false })
  expect(addParams(o, true)).not.toHaveProperty('ratioLimit')
  Object.assign(o, { start: true, force: true, rename: 'x', dlLimit: 10, savePath: '/a', share: 'custom', ratio: 0 })
  expect(addParams(o, false)).toMatchObject({ forced: true, rename: undefined, dlLimit: 10240, savepath: '/a', ratioLimit: 0, seedingTimeLimit: -1 })
  o.auto = true
  expect(addParams(o, true)).toMatchObject({ rename: 'x', savepath: undefined, useDownloadPath: undefined })
})
