import { readFile } from 'node:fs/promises'
import { api, harbour, until } from './server'
import { button, confirm, eventually, expect, open, row, sheet, test } from './test'
import { makeTorrent } from './torrent'

const album = makeTorrent('Field recordings', {
  files: { 'side a/dawn.flac': 20000, 'side a/rain.flac': 9000, 'side b/wind.flac': 7000, 'notes.txt': 300 },
  trackers: ['http://localhost:9/announce'], comment: 'Recorded outside',
})
const files = async () => Object.fromEntries((await api.get('torrents/files', { hash: album.hash })).map((x: { name: string; priority: number }) => [x.name, x.priority]))
const trackers = async () => (await api.get('torrents/trackers', { hash: album.hash })).filter((x: { url: string }) => !x.url.startsWith('**')).map((x: { url: string; tier: number }) => [x.url, x.tier])

test('shows the general facts, and tabs survive reload and browser back', async ({ page }) => {
  await api.add(album)
  await open(page)
  await row(page, album.name).click()
  await expect(page.getByRole('heading', { level: 1, name: album.name })).toBeVisible()
  for (const text of [album.hash, 'Recorded outside', '/downloads']) await expect(page.locator('main').getByText(text).first()).toBeVisible()
  await page.getByRole('tab', { name: 'Trackers' }).click()
  await expect(page).toHaveURL(new RegExp(`${album.hash}/trackers$`))
  await page.reload()
  await expect(page.getByRole('tab', { name: 'Trackers', selected: true })).toBeVisible()
  await expect(page.locator('main').getByText('http://localhost:9/announce').first()).toBeVisible()
  await page.goBack()
  await expect(row(page, album.name)).toBeVisible()
})

test('starts and stops from the header @once', async ({ page }) => {
  await api.add(album)
  await open(page, `/torrent/${album.hash}`)
  await button(page, 'Start').click()
  await eventually(async () => (await api.torrent(album.hash))!.state).toBe('stalledDL')
  await button(page, 'Stop').click()
  await eventually(async () => (await api.torrent(album.hash))!.state).toBe('stoppedDL')
})

test.describe('files', () => {
  test.beforeEach(async ({ page }) => {
    await api.add(album)
    await open(page, `/torrent/${album.hash}/files`)
    await expect(button(page, 'Actions: side a')).toBeVisible()
  })

  test('sets the priority of a folder and filters', async ({ page }) => {
    await button(page, 'Actions: side a').click()
    await button(sheet(page, 'side a'), 'Do not download').click()
    await eventually(files).toEqual({
      'Field recordings/side a/dawn.flac': 0, 'Field recordings/side a/rain.flac': 0,
      'Field recordings/side b/wind.flac': 1, 'Field recordings/notes.txt': 1,
    })
    await expect(sheet(page)).toHaveCount(0)
    await page.getByRole('searchbox', { name: 'Filter files' }).fill('wind')
    await expect(button(page, 'Actions: wind.flac')).toBeVisible()
    await expect(button(page, 'Actions: notes.txt')).toHaveCount(0)
  })

  test('renames a file, then several at once', async ({ page }) => {
    await button(page, 'Actions: notes.txt').click()
    await button(sheet(page, 'notes.txt'), 'Rename').click()
    await sheet(page, 'Rename file').getByRole('textbox').fill('liner notes.txt')
    await button(sheet(page, 'Rename file'), 'Rename').click()
    await expect(button(page, 'Actions: liner notes.txt')).toBeVisible()

    await button(page, 'Bulk rename').click()
    const bulk = sheet(page, 'Bulk rename')
    await bulk.getByLabel('Search for').fill('.flac')
    await bulk.getByLabel('Replace with').fill('.wav')
    await expect(bulk).toContainText('Preview · 3 of')
    await button(bulk, 'Replace all (3)').click()
    await eventually(async () => Object.keys(await files()).sort()).toEqual([
      'Field recordings/liner notes.txt', 'Field recordings/side a/dawn.wav', 'Field recordings/side a/rain.wav', 'Field recordings/side b/wind.wav',
    ])
  })
})

test('bulk rename shifts 1, 2, 3 to 2, 3, 4 without losing a file', async ({ page }) => {
  const parts = makeTorrent('Parts', { files: { '1.txt': 101, '2.txt': 102, '3.txt': 103 } })
  await api.add(parts)
  await open(page, `/torrent/${parts.hash}/files`)
  await button(page, 'Bulk rename').click()
  const bulk = sheet(page, 'Bulk rename')
  await bulk.getByRole('switch', { name: 'Regular expression' }).click()
  await bulk.getByLabel('Search for').fill('\\d')
  await bulk.getByLabel('Replace with').fill('$d')
  await bulk.getByLabel('Count from').fill('2')
  await button(bulk, 'Replace all (3)').click()
  // The sizes tell which file is which.
  await eventually(async () => (await api.get('torrents/files', { hash: parts.hash })).map((x: { name: string; size: number }) => [x.name, x.size]))
    .toEqual([['Parts/2.txt', 101], ['Parts/3.txt', 102], ['Parts/4.txt', 103]])
})

test('downloads a finished file to this device', async ({ page }) => {
  await api.add(harbour, { stopped: false })
  await until(async () => (await api.torrent(harbour.hash))!.progress === 1)
  await open(page, `/torrent/${harbour.hash}/files`)
  await button(page, `Actions: ${harbour.name}`).click()
  const [download] = await Promise.all([page.waitForEvent('download'), button(sheet(page, harbour.name), 'Download to this device').click()])
  expect((await readFile(await download.path())).equals(harbour.content)).toBe(true)
})

test('adds, edits and removes trackers', async ({ page }) => {
  await api.add(album)
  await open(page, `/torrent/${album.hash}/trackers`)
  await button(page, 'Add').click()
  await sheet(page, 'Add trackers').getByRole('textbox').fill('not a url')
  await button(sheet(page, 'Add trackers'), 'Add').click()
  await expect(page.getByRole('alert')).toContainText('Not a tracker address: not a url')
  expect(await trackers()).toHaveLength(1)
  // The form comes back with the text, ready to be corrected.
  await expect(sheet(page, 'Add trackers').getByRole('textbox')).toHaveValue('not a url')
  await sheet(page, 'Add trackers').getByRole('textbox').fill('http://localhost:9/second\n\nhttp://localhost:9/third')
  await button(sheet(page, 'Add trackers'), 'Add').click()
  await eventually(async () => (await trackers()).length).toBe(3)

  await page.getByRole('button', { name: /localhost:9\/second/ }).click()
  await button(sheet(page, 'Tracker'), 'Edit').click()
  await sheet(page, 'Edit tracker').getByLabel('URL').fill('http://localhost:9/edited')
  await sheet(page, 'Edit tracker').getByLabel('Tier').fill('7')
  await button(sheet(page, 'Edit tracker'), 'Save').click()
  await eventually(trackers).toContainEqual(['http://localhost:9/edited', 7])

  await button(page, 'Select').click()
  await button(page, 'All').click()
  await button(page.getByRole('toolbar'), 'Actions').click()
  await button(sheet(page, '3 trackers'), 'Remove').click()
  await confirm(page, 'Remove 3 trackers?', 'Remove')
  await eventually(trackers).toEqual([])
  await expect(page.getByText('No trackers.')).toBeVisible()
})

test('adds, edits and removes web seeds @once', async ({ page }) => {
  const seeds = async () => (await api.get('torrents/webseeds', { hash: album.hash })).map((x: { url: string }) => x.url)
  await api.add(album)
  await open(page, `/torrent/${album.hash}/webseeds`)
  await button(page, 'Add').click()
  await sheet(page, 'Add web seeds').getByRole('textbox').fill('http://localhost:9/seed/')
  await button(sheet(page, 'Add web seeds'), 'Add').click()
  await page.getByRole('button', { name: 'http://localhost:9/seed/' }).click()
  await button(sheet(page, 'Web seed'), 'Edit').click()
  await sheet(page, 'Edit web seed').getByRole('textbox').fill('http://localhost:9/other/')
  await button(sheet(page, 'Edit web seed'), 'Save').click()
  await eventually(seeds).toEqual(['http://localhost:9/other/'])
  await page.getByRole('button', { name: 'http://localhost:9/other/' }).click()
  await button(sheet(page, 'Web seed'), 'Remove').click()
  await confirm(page, 'Remove this web seed?', 'Remove')
  await eventually(seeds).toEqual([])
})

test('adds peers, lists them and bans one', async ({ page }) => {
  await api.add(album, { stopped: false })
  // No second client here: the list is stubbed, adding and banning are real.
  const peer = { ip: '203.0.113.7', port: 6881, client: 'Test client 1.0', connection: 'BT', country: '', country_code: '', dl_speed: 2048, up_speed: 0, downloaded: 4096, uploaded: 0, files: '', flags: 'D', flags_desc: '', progress: 0.5, relevance: 1, contribution: 0, peer_id_client: '-TS-' }
  await page.route('**/sync/torrentPeers*', (route) => route.fulfill({ json: { full_update: true, rid: 1, show_flags: false, peers: { '203.0.113.7:6881': peer } } }))
  await open(page, `/torrent/${album.hash}/peers`)
  await expect(page.locator('main')).toContainText('Test client 1.0')
  await button(page, 'Add').click()
  await sheet(page, 'Add peers').getByRole('textbox').fill('127.0.0.1:9\nnot a peer')
  const sent = page.waitForResponse('**/torrents/addPeers')
  await button(sheet(page, 'Add peers'), 'Add').click()
  expect((await sent).ok()).toBe(true)
  await page.getByRole('button', { name: /Test client 1.0/ }).click()
  await button(sheet(page, '203.0.113.7:6881'), 'Ban permanently').click()
  await button(sheet(page, 'Ban this peer?'), /^Ban/).click()
  await eventually(async () => (await api.prefs()).banned_IPs).toBe('203.0.113.7')
})

test('says so when the torrent is removed elsewhere', async ({ page }) => {
  await api.add(album)
  await open(page, `/torrent/${album.hash}/files`)
  await expect(button(page, 'Actions: side a')).toBeVisible()
  await api.post('torrents/delete', { hashes: album.hash, deleteFiles: false })
  await expect(page.getByText('Torrent not found')).toBeVisible()
  await page.getByRole('link', { name: 'Go to torrents' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Torrents' })).toBeVisible()
})
