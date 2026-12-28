import { api, harbour, lighthouse } from './server'
import { button, confirm, eventually, expect, open, sheet, test } from './test'

const path = '/config/webui/rivolo/public/fixtures/rivolotest.py'
const plugins = () => api.get('search/plugins')
const result = (page: Parameters<typeof sheet>[0], name: string) => page.locator('main').getByRole('listitem').filter({ hasText: name })
const search = async (page: Parameters<typeof sheet>[0], text: string) => {
  await page.getByRole('searchbox', { name: 'What are you looking for?' }).fill(text)
  await button(page.getByRole('search'), 'Search').click()
}

test('installs, disables and removes a plugin @once', async ({ page }) => {
  await open(page, '/search')
  await expect(page.getByText('No search plugins yet')).toBeVisible()
  await button(page, 'Install a plugin').click()
  const list = sheet(page, 'Search plugins')
  const source = list.getByLabel('Web address or path on the server')
  await source.fill('/downloads/missing.py')
  await button(list, 'Install').click()
  await expect(list.getByRole('alert')).toBeVisible()
  await source.fill(path)
  await button(list, 'Install').click()
  const toggle = list.getByRole('switch', { name: 'Rivolo test' })
  await expect(toggle).toBeChecked()
  await toggle.click()
  await eventually(async () => (await plugins())[0].enabled).toBe(false)
  await toggle.click()
  await eventually(async () => (await plugins())[0].enabled).toBe(true)
  await button(list, 'Uninstall Rivolo test').click()
  await confirm(page, 'Uninstall Rivolo test?', 'Uninstall')
  await eventually(plugins).toEqual([])
})

test.describe('with a plugin', () => {
  test.beforeEach(async ({ page }) => {
    await api.post('search/installPlugin', { sources: path })
    await eventually(async () => (await plugins()).length).toBe(1)
    await open(page, '/search')
  })

  test('searches, filters and downloads a result', async ({ page }) => {
    await search(page, 'film')
    await expect(page.getByRole('status').filter({ hasText: '2 results' })).toBeVisible()
    await button(page, 'Sort and filter').click()
    await sheet(page, 'Sort and filter').getByRole('spinbutton', { name: 'Seeds: From' }).fill('5')
    await button(sheet(page, 'Sort and filter'), 'Show results').click()
    await expect(result(page, 'Harbour film')).toBeVisible()
    await expect(result(page, 'Lighthouse film')).toHaveCount(0)
    await button(page, 'Download Harbour film').click()
    await eventually(async () => (await api.torrent(harbour.hash))?.progress).toBe(1)
    await expect(button(page, 'Sent to qBittorrent')).toBeDisabled()
  })

  test('downloads with options, through the add sheet @once', async ({ page }) => {
    await search(page, 'film')
    await result(page, 'Lighthouse film').getByRole('button', { name: /Lighthouse film/ }).first().click()
    await button(sheet(page, 'Details'), 'Download with options…').click()
    const add = sheet(page, 'Add torrents')
    await add.getByText('Options', { exact: true }).click()
    await add.getByRole('switch', { name: 'Start torrent' }).click()
    await button(add, 'Add').click()
    await eventually(async () => (await api.torrent(lighthouse.hash))?.state).toBe('stoppedDL')
  })

  test('stops a slow search, keeps searches after a reload and closes them', async ({ page }) => {
    const status = () => api.get('search/status')
    await search(page, 'slow')
    await expect(result(page, 'Harbour film')).toBeVisible()
    await button(page.getByRole('search'), 'Stop').click()
    await eventually(async () => (await status())[0].status).toBe('Stopped')
    await search(page, 'nothing')
    await expect(page.getByText('No results')).toBeVisible()
    await page.reload()
    await expect(page.getByRole('tab')).toHaveCount(2)
    await page.getByRole('tab', { name: /slow/ }).click()
    await expect(result(page, 'Harbour film')).toBeVisible()
    await button(page, 'Close this search').click()
    await expect(page.getByRole('tab')).toHaveCount(1)
    await eventually(async () => (await status()).length).toBe(1)
  })
})
