import { expect, it } from 'vitest'
import { clientDataChanges, fromClientData, ui } from './ui-prefs'

it('reads only known, well-typed preferences from clientdata', () => {
  expect(fromClientData({ 'qbit-minimal.sort': 'name', 'qbit-minimal.columns': 'x', 'qbit-minimal.theme': 'dark', qbt_sort: 1, 'qbit-minimal.old': 1 })).toEqual({ sort: 'name' })
})

it('stores only what changed, never the theme', () => {
  expect(clientDataChanges(ui, {})).toEqual({})
  expect(clientDataChanges({ ...ui, theme: 'dark', sort: 'name', columns: ['a'] }, { columns: '["a"]' })).toEqual({ 'qbit-minimal.sort': 'name' })
  // Back to a default the server holds a different value for.
  expect(clientDataChanges(ui, { sort: '"name"' })).toEqual({ 'qbit-minimal.sort': ui.sort })
})
