import { expect, it } from 'vitest'
import { clientDataChanges, fromClientData, ui } from './ui-prefs'

it('reads only known, well-typed preferences from clientdata', () => {
  expect(fromClientData({ 'rivolo.sort': 'name', 'rivolo.columns': 'x', 'rivolo.theme': 'dark', qbt_sort: 1, 'rivolo.old': 1 })).toEqual({ sort: 'name' })
})

it('stores only what changed, never the theme', () => {
  expect(clientDataChanges(ui, {})).toEqual({})
  expect(clientDataChanges({ ...ui, theme: 'dark', sort: 'name', columns: ['a'] }, { columns: '["a"]' })).toEqual({ 'rivolo.sort': 'name' })
  // Back to a default the server holds a different value for.
  expect(clientDataChanges(ui, { sort: '"name"' })).toEqual({ 'rivolo.sort': ui.sort })
})
