import { expect, it } from 'vitest'
import { baseName, defaultForm, restoreForm, taskParams } from './creator'

it('builds the parameters of torrentcreator/addTask', () => {
  const form = { ...defaultForm, sourcePath: ' /a/b ', trackerURLs: 'udp://a:1/x?y=1|2\n\nudp://b:1\n', optimizeAlignment: true, paddedFileSizeLimit: 16 }
  expect(taskParams(form, '', true)).toMatchObject({
    sourcePath: '/a/b', format: 'hybrid', trackers: 'udp%3A%2F%2Fa%3A1%2Fx%3Fy%3D1%7C2||udp%3A%2F%2Fb%3A1', urlSeeds: undefined, torrentFilePath: undefined,
  })
  expect(taskParams(form, '/a.torrent', false)).toMatchObject({ optimizeAlignment: true, paddedFileSizeLimit: 16384, torrentFilePath: '/a.torrent' })
  expect(taskParams(form, '', false)).not.toHaveProperty('format')
})

it('restores values saved by the stock WebUI', () => {
  expect(restoreForm({ pieceSize: '32768', privateTorrent: true, comments: null, other: 1 }))
    .toEqual({ ...defaultForm, pieceSize: 32768, privateTorrent: true })
  expect(restoreForm(undefined)).toEqual(defaultForm)
})

it('names a task after its source', () => {
  expect(baseName('/downloads/My files/')).toBe('My files')
  expect(baseName('C:\\x\\y')).toBe('y')
  expect(baseName('/')).toBe('/')
})
