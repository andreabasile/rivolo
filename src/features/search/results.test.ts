import { describe, expect, it } from 'vitest'
import { containsAllTerms, emptyFilter, failedPlugins, filterResults, httpUrl, sortResults, type SearchResult } from './results'

const row = (fileName: string, fileSize: number, nbSeeders: number): SearchResult =>
  ({ fileName, fileSize, nbSeeders, nbLeechers: 0, fileUrl: '', engineName: '', siteUrl: '', descrLink: '', pubDate: 0 })
const rows = [row('Linux Mint 22', 3 * 1024 ** 3, 50), row('Debian 13 netinst', 600 * 1024 ** 2, 5), row('Debian 9', -1, -1)]
const names = (list: SearchResult[]) => list.map((r) => r.fileName)

describe('filterResults', () => {
  it('returns everything with an empty filter', () => expect(filterResults(rows, emptyFilter())).toHaveLength(3))
  it('matches all words, and excludes -words', () => {
    expect(names(filterResults(rows, { ...emptyFilter(), text: 'debian -netinst' }))).toEqual(['Debian 9'])
    expect(containsAllTerms('a b', ['+b'])).toBe(true)
  })
  it('can require the searched words in the name', () =>
    expect(names(filterResults(rows, emptyFilter(), 'linux'))).toEqual(['Linux Mint 22']))
  it('applies size with units and hides unknown sizes only below a minimum', () => {
    expect(names(filterResults(rows, { ...emptyFilter(), minSize: 1, minUnit: 'GiB' }))).toEqual(['Linux Mint 22'])
    expect(filterResults(rows, { ...emptyFilter(), maxSize: 1, maxUnit: 'GiB' })).toHaveLength(2)
  })
  it('swaps inverted limits', () =>
    expect(names(filterResults(rows, { ...emptyFilter(), minSeeds: 60, maxSeeds: 10 }))).toEqual(['Linux Mint 22']))
})

it('sorts names naturally and numbers by value', () => {
  expect(names(sortResults([...rows], 'fileName', false))).toEqual(['Debian 9', 'Debian 13 netinst', 'Linux Mint 22'])
  expect(names(sortResults([...rows], 'nbSeeders', true))[0]).toBe('Linux Mint 22')
})

it('only accepts http(s) links', () => {
  expect(httpUrl('https://example.org/a')).toBe('https://example.org/a')
  for (const bad of ['javascript:alert(1)', 'data:text/html,x', 'file:///etc/passwd', '//example.org', '']) expect(httpUrl(bad)).toBeUndefined()
})

it('finds failed plugins in a traceback', () =>
  expect(failedPlugins('File "/x/nova3/engines/foo.py", line 3\nFile "/x/nova3/engines/foo.py"\nFile "/x/nova3/nova2.py"')).toEqual(['foo']))
