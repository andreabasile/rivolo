import { readFile } from 'node:fs/promises'
import { api, LOCAL, harbour } from './server'
import { button, confirm, eventually, expect, open, row, sheet, test } from './test'
import { makeTorrent } from './torrent'

const album = makeTorrent('Field recordings', { files: { 'dawn.flac': 20000, 'rain.flac': 9000, 'notes.txt': 300 }, comment: 'Recorded outside' })
const upload = (x: typeof album) => ({ name: `${x.name}.torrent`, mimeType: 'application/x-bittorrent', buffer: x.data })
const form = (page: Parameters<typeof sheet>[0]) => sheet(page, 'Add torrents')

test('adds a magnet link with options', async ({ page }) => {
  await api.post('torrents/createCategory', { category: 'films', savePath: '/downloads/films' })
  await api.post('torrents/createTags', { tags: 'later' })
  await open(page)
  await button(page, 'Add torrent').first().click()
  const add = form(page)
  await add.getByRole('textbox', { name: 'Links' }).fill(harbour.magnet)
  await expect(add.getByRole('listitem')).toContainText('Harbour.bin')
  await add.getByRole('combobox', { name: /^Category/ }).selectOption('films')
  await expect(add).toContainText('/downloads/films')
  await add.getByText('Options', { exact: true }).click()
  await add.getByRole('combobox', { name: 'Save path' }).fill('/downloads/custom')
  await add.getByLabel('Rename torrent').fill('Quiet harbour')
  await button(add, 'later').click()
  await add.getByRole('switch', { name: 'Start torrent' }).click()
  await add.getByRole('switch', { name: 'Download in sequential order' }).click()
  await add.getByLabel('Download limit').fill('64')
  await add.getByRole('combobox', { name: 'Share limits' }).selectOption('Set limits')
  await add.getByLabel('Ratio').fill('2')
  await button(add, 'Add').click()
  await expect(add).toHaveCount(0)
  await expect(row(page, 'Quiet harbour')).toBeVisible()
  expect(await api.torrent(harbour.hash)).toMatchObject({
    name: 'Quiet harbour', category: 'films', tags: 'later', save_path: '/downloads/custom', state: 'stoppedDL', seq_dl: true, dl_limit: 65536, ratio_limit: 2,
  })
})

test('adds a file after choosing its contents, then reports a duplicate', async ({ page }) => {
  await open(page)
  await button(page, 'Add torrent').first().click()
  const add = form(page)
  await add.locator('input[type=file]').setInputFiles(upload(album))
  await add.getByRole('listitem').getByRole('button', { name: /^Field recordings/ }).click()
  const contents = sheet(page, album.name)
  await expect(contents).toContainText('Recorded outside')
  await contents.getByLabel('Priority of rain.flac').selectOption('Do not download')
  await contents.getByLabel('Priority of dawn.flac').selectOption('Maximum')
  await button(contents, 'Close').first().click()
  await expect(add.getByRole('listitem')).toContainText('2 of 3 files')
  await button(add, 'Add').click()
  await expect(row(page, album.name)).toBeVisible()
  const files = await api.get('torrents/files', { hash: album.hash })
  expect(Object.fromEntries(files.map((x: { name: string; priority: number }) => [x.name.split('/').pop(), x.priority]))).toEqual({ 'dawn.flac': 7, 'rain.flac': 0, 'notes.txt': 1 })

  await button(page, 'Add torrent').first().click()
  await add.locator('input[type=file]').setInputFiles([upload(album), { ...upload(album), name: 'broken.torrent', buffer: Buffer.from('not a torrent') }])
  await expect(add).toContainText('Not a valid torrent file')
  await button(add, /^Add/).last().click()
  await expect(add).toContainText('Already in the list')
  expect(await api.torrents()).toHaveLength(1)
})

test('adds several links at once and downloads one from the web @once', async ({ page }) => {
  await open(page)
  await button(page, 'Add torrent').first().click()
  await form(page).getByRole('textbox', { name: 'Links' }).fill(`${LOCAL}/${harbour.name}.torrent\n${album.magnet}\nrubbish`)
  await expect(form(page)).toContainText('Not a magnet link, URL or info hash')
  await button(form(page), 'Remove rubbish').click()
  await button(form(page), 'Add 2 torrents').click()
  await eventually(async () => (await api.torrent(harbour.hash))?.progress).toBe(1)
  await eventually(async () => (await api.torrents()).length).toBe(2)
})

for (const path of ['/?add=', 'download='])
  test(`opens a link handed over as #${path}`, async ({ page }) => {
    await page.goto(`/#${path}${encodeURIComponent(harbour.magnet)}`)
    await expect(form(page).getByRole('listitem')).toContainText('Harbour.bin')
    await expect(page).toHaveURL(/#\/$/)
    expect(await api.torrents()).toEqual([])
  })

test('creates a torrent and downloads it', async ({ page }) => {
  await open(page, '/creator')
  await button(page, 'New torrent').first().click()
  const create = sheet(page, 'New torrent')
  await create.getByLabel('File or folder to share').fill('/downloads/Sample collection 1')
  await create.getByRole('textbox', { name: /^Trackers/ }).fill('http://localhost:9/announce')
  await create.getByRole('switch', { name: /^Private torrent/ }).click()
  await create.getByText('Options', { exact: true }).click()
  await create.getByLabel('Comment').fill('Made by a test')
  await button(create, 'Create torrent').click()
  const task = page.getByRole('listitem').filter({ hasText: 'Sample collection 1' })
  await expect(task).toContainText('Finished')
  const [download] = await Promise.all([page.waitForEvent('download'), button(page, 'Download .torrent of Sample collection 1').click()])
  const data = await readFile(await download.path())
  for (const text of ['Made by a test', 'http://localhost:9/announce', '7:privatei1e', 'readme.txt']) expect(data.includes(text), text).toBe(true)

  await button(page, 'Remove the task of Sample collection 1').click()
  await confirm(page, 'Remove this task?', 'Remove')
  await eventually(() => api.get('torrentcreator/status')).toEqual([])
})

test('explains why a torrent could not be created @once', async ({ page }) => {
  await open(page, '/creator')
  await button(page, 'New torrent').first().click()
  await sheet(page, 'New torrent').getByLabel('File or folder to share').fill('/downloads/does not exist')
  await button(sheet(page, 'New torrent'), 'Create torrent').click()
  await expect(page.locator('main')).toContainText('Failed')
})

test('downloads Big Buck Bunny metadata from real peers @network', async ({ page }) => {
  test.setTimeout(120_000)
  await api.setPrefs({ dht: true })
  await open(page)
  await button(page, 'Add torrent').first().click()
  await form(page).getByRole('textbox', { name: 'Links' }).fill('magnet:?xt=urn:btih:dd8255ecdc7ca55fb0bbf81323d87062db1f6d1c&dn=Big+Buck+Bunny&tr=udp%3A%2F%2Ftracker.opentrackr.org%3A1337')
  await form(page).getByRole('button', { name: /^Big Buck Bunny/ }).click()
  await expect(sheet(page, 'Big Buck Bunny').getByText('Big Buck Bunny.mp4')).toBeVisible({ timeout: 100_000 })
})
