import { readFile } from 'node:fs/promises'
import type { Page } from '@playwright/test'
import { api, harbour, lighthouse, LOCAL } from './server'
import { button, confirm, eventually, expect, open, sheet, test } from './test'

const url = `${LOCAL}/feed.xml`
const items = () => api.get('rss/items', { withData: true })
const rules = () => api.get('rss/rules')
const addFeed = async (path = 'News') => {
  await api.post('rss/addFeed', { url, path })
  await api.post('rss/refreshItem', { itemPath: path })
  await eventually(async () => (await items())[path].articles?.length).toBe(2)
}

/** The feed itself, not its articles, which are links too on desktop. */
const feedLink = (page: Page, name: string) => page.locator('main').getByRole('link', { name: new RegExp(`^${name}`) })

test('adds, edits and removes a feed and a folder', async ({ page }) => {
  await open(page, '/rss')
  await button(page, 'Add feed').click()
  const form = sheet(page, 'Add feed')
  await button(form, 'Add').click()
  await expect(form.getByRole('alert').first()).toBeVisible()
  await form.getByLabel('Feed URL').fill(url)
  await form.getByLabel('Name').fill('News')
  await button(form, 'Add').click()
  await eventually(async () => (await items()).News?.url).toBe(url)
  // Automatic updates are off in a new qBittorrent, so nothing is fetched until asked.
  await button(page, 'Update all').click()
  await expect(page.locator('main').getByRole('link', { name: /News.*2 unread/ })).toBeVisible()

  await button(page, 'Add').first().click()
  await button(sheet(page, 'Add'), 'Add folder').click()
  await sheet(page, 'Add folder').getByLabel('Name').fill('Sea')
  await button(sheet(page, 'Add folder'), 'Add').click()
  await feedLink(page, 'News').click()
  await button(page, 'Actions').click()
  await button(sheet(page, 'News'), 'Edit feed').click()
  await sheet(page, 'Edit feed').getByLabel('Name').fill('Harbour')
  await sheet(page, 'Edit feed').getByLabel('Folder').selectOption('Sea')
  await button(sheet(page, 'Edit feed'), 'Save').click()
  await eventually(async () => Object.keys((await items()).Sea ?? {})).toEqual(['Harbour'])

  await button(page, 'Actions').click()
  await button(sheet(page, 'Harbour'), 'Remove').click()
  await confirm(page, 'Remove feed “Harbour”?', 'Remove')
  await eventually(items).toEqual({ Sea: {} })
})

test('reads articles safely, marks them read and downloads one', async ({ page }) => {
  await addFeed()
  await open(page, '/rss')
  await feedLink(page, 'News').click()
  await page.getByRole('link', { name: /Harbour S01E01/ }).click()
  // The article carries a script and an outside image: the guard fails the test if either gets through.
  await expect(page.frameLocator('iframe').getByText('at dawn')).toBeVisible()
  await expect(page).not.toHaveTitle('hacked')
  await eventually(async () => (await items()).News.articles.find((x: { id: string }) => x.id === 'h1').isRead).toBe(true)
  await button(page, 'Download torrent').click()
  await button(sheet(page, 'Add torrents'), 'Add').click()
  await eventually(async () => (await api.torrent(harbour.hash))?.progress).toBe(1)

  await page.goto('/#/rss')
  await feedLink(page, 'News').click()
  await button(page, 'Mark all as read').click()
  await eventually(async () => (await items()).News.articles.every((x: { isRead?: boolean }) => x.isRead)).toBe(true)
})

test('a rule downloads the matching article by itself', async ({ page, phone }) => {
  await addFeed()
  await api.post('torrents/createCategory', { category: 'films' })
  await open(page, '/rss')
  await page.getByRole('tab', { name: 'Rules' }).click()
  await button(page, 'New rule').last().click()
  await sheet(page).getByRole('textbox').fill('Lamps')
  await button(sheet(page), 'Create').click()
  await page.getByLabel('Must contain').fill('lighthouse')
  await page.getByRole('textbox', { name: /^Episode filter/ }).fill('nonsense')
  await expect(page.getByRole('alert')).toContainText('Write it as')
  await page.getByRole('textbox', { name: /^Episode filter/ }).fill('1x2;')
  await page.getByRole('checkbox', { name: 'News' }).check()
  await page.getByRole('combobox', { name: /^Category/ }).selectOption('films')
  await button(page, 'Save').click()
  await eventually(async () => (await rules()).Lamps).toMatchObject({ enabled: true, mustContain: 'lighthouse', episodeFilter: '1x2;', affectedFeeds: [url] })

  if (phone) await page.getByRole('tab', { name: 'Matches' }).click()
  await expect(page.getByText('Lighthouse S01E02')).toBeVisible()
  await expect(page.locator('main').getByText('Harbour S01E01')).toHaveCount(0)

  await page.goto('/#/rss/rules')
  await page.getByRole('switch', { name: /^Download automatically/ }).click()
  await eventually(() => api.prefs()).toMatchObject({ rss_processing_enabled: true, rss_auto_downloading_enabled: true })
  await eventually(async () => await api.torrent(lighthouse.hash)).toMatchObject({ category: 'films', progress: 1 })
  expect(await api.torrents()).toHaveLength(1)
})

test('switches, clones, exports and removes rules', async ({ page }) => {
  await api.post('rss/setRule', { ruleName: 'Lamps', ruleDef: JSON.stringify({ enabled: true, mustContain: 'lamp' }) })
  await open(page, '/rss/rules')
  await page.getByRole('switch', { name: 'Enable Lamps' }).click()
  await eventually(async () => (await rules()).Lamps.enabled).toBe(false)

  await button(page, 'Actions').first().click()
  const [download] = await Promise.all([page.waitForEvent('download'), button(sheet(page, 'Rules'), 'Export rules').click()])
  expect(JSON.parse(await readFile(await download.path(), 'utf8')).Lamps.mustContain).toBe('lamp')

  await page.getByRole('link', { name: /Lamps/ }).click()
  await button(page, 'Actions').last().click()
  await button(sheet(page, 'Lamps'), 'Clone rule').click()
  await button(sheet(page, 'Clone rule'), 'Clone').click()
  await eventually(async () => Object.keys(await rules()).sort()).toEqual(['Lamps', 'Lamps copy'])
  await expect(page.getByRole('heading', { name: 'Lamps copy' }).first()).toBeVisible()
  await button(page, 'Actions').last().click()
  await button(sheet(page, 'Lamps copy'), 'Remove').click()
  await confirm(page, 'Remove rule “Lamps copy”?', 'Remove')
  await eventually(async () => Object.keys(await rules())).toEqual(['Lamps'])
})
