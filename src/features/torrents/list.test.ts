import { nextTick } from 'vue'
import { beforeEach, expect, it } from 'vitest'
import { applyMainData, store } from '@/lib/sync'
import type { MainData } from '@/lib/types'
import { clearFilters, clearSelection, filters, freezeFilters, select, selected, visible } from './list'

const torrent = (name: string, over = {}) => ({ name, state: 'stalledUP', category: '', tags: '', dlspeed: 0, upspeed: 0, ...over }) as never
const load = async (data: Omit<MainData, 'rid'>) => {
  applyMainData(store, { rid: 1, ...data })
  await nextTick()
}

beforeEach(async () => {
  clearFilters()
  clearSelection()
  await load({
    full_update: true,
    torrents: { a: torrent('A', { category: 'films', tags: 'x' }), b: torrent('B'), c: torrent('C') },
    categories: { films: { name: 'films' } }, tags: ['x'], trackers: { 'udp://t.org/announce': ['a'] },
  })
})

const cases = [
  ['category', 'films', { categories_removed: ['films'], torrents: { a: { category: '' } } }],
  ['tag', 'x', { tags_removed: ['x'], torrents: { a: { tags: '' } } }],
  ['tracker', 't.org', { trackers_removed: ['udp://t.org/announce'] }],
] as const
it.each(cases)('a bulk action never widens when its %s is deleted elsewhere', async (kind, value, change) => {
  filters[kind] = value
  await nextTick()
  const scope = freezeFilters()
  expect([scope.hashes.value, scope.gone.value]).toEqual([['a'], undefined])
  await load(change as never)
  expect(visible.value).toHaveLength(3) // the list itself falls back to everything
  expect([scope.hashes.value, scope.gone.value]).toEqual([[], value])
})

it('does not bring hidden selections back when a filter falls back', async () => {
  select('b')
  filters.category = 'films'
  await nextTick()
  select('a', 'toggle')
  expect(selected.value).toEqual(['a'])
  filters.category = null
  await nextTick()
  expect(selected.value).toEqual(['a'])

  select('b')
  filters.category = 'films'
  await nextTick()
  await load({ categories_removed: ['films'], torrents: { a: { category: '' } } })
  expect(selected.value).toEqual([])
})
