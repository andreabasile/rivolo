import { expect, it } from 'vitest'
import { fromInput, fromServer, replaceCookie, toInput } from './cookies'

const cookie = (name: string, value = '') => ({ domain: 'a.example', path: '/', name, value })

it('reads cookies as the server encodes them', () => {
  expect(fromServer({ ...cookie('a', 'Ã©1'), expirationDate: -1 })).toEqual(cookie('a', 'é1'))
  expect(fromServer({ ...cookie('a', '\xff'), expirationDate: 5 })).toEqual({ ...cookie('a', '\xff'), expirationDate: 5 })
})

it('adds, edits and deletes', () => {
  const list = [cookie('a'), cookie('b')]
  expect(replaceCookie(list, null, cookie('c'))).toHaveLength(3)
  expect(replaceCookie(list, null, cookie('a', 'new'))).toEqual([cookie('b'), cookie('a', 'new')])
  expect(replaceCookie(list, cookie('a'), cookie('z'))).toEqual([cookie('b'), cookie('z')])
  expect(replaceCookie(list, cookie('a'), null)).toEqual([cookie('b')])
})

it('round-trips local dates', () => {
  expect(fromInput(toInput(1999999980))).toBe(1999999980)
  expect(fromInput('')).toBeUndefined()
})
