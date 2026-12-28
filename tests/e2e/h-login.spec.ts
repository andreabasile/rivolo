import type { Page } from '@playwright/test'
import { api, BASE_URL } from './server'
import { actions, button, expect, open, row, sheet, test } from './test'
import { makeTorrent } from './torrent'

const alpha = makeTorrent('Alpha')
const login = async (page: Page, password: string) => {
  await page.getByLabel('Username').fill('admin')
  await page.getByLabel('Password', { exact: true }).fill(password)
  await button(page, 'Log in').click()
}

test.beforeEach(async () => {
  await api.add(alpha)
  await api.setPrefs({ web_ui_password: 'correct horse', bypass_auth_subnet_whitelist_enabled: false })
})
// The other tests rely on the open door that dev-instance.sh leaves.
test.afterEach(async () => {
  const signIn = await fetch(`${BASE_URL}/api/v2/auth/login`, { method: 'POST', body: new URLSearchParams({ username: 'admin', password: 'correct horse' }) })
  const cookie = signIn.headers.getSetCookie().map((x) => x.split(';')[0]).join('; ')
  await fetch(`${BASE_URL}/api/v2/app/setPreferences`, { method: 'POST', headers: { cookie }, body: new URLSearchParams({ json: JSON.stringify({ bypass_auth_subnet_whitelist_enabled: true }) }) })
  await api.get('app/version')
})

test('refuses a wrong password, then signs in and out', async ({ page }) => {
  await page.goto('/')
  await login(page, 'wrong')
  await expect(page.getByRole('alert')).toHaveText('Wrong username or password.')
  await login(page, 'correct horse')
  await expect(row(page, 'Alpha')).toBeVisible()
  await page.reload()
  await expect(row(page, 'Alpha')).toBeVisible()
  await page.goto('/#/more')
  await button(page, 'Log out').click()
  await expect(button(page, 'Log in')).toBeVisible()
  await page.reload()
  await expect(button(page, 'Log in')).toBeVisible()
})

test('a session that ends asks to sign in and comes back to the same screen', async ({ page, context }) => {
  await page.goto(`/#/torrent/${alpha.hash}/files`)
  await login(page, 'correct horse')
  await expect(page.getByRole('heading', { level: 1, name: 'Alpha' })).toBeVisible()
  await context.clearCookies()
  await expect(button(page, 'Log in')).toBeVisible()
  await login(page, 'correct horse')
  await expect(page.getByRole('heading', { level: 1, name: 'Alpha' })).toBeVisible()
  await expect(page.getByRole('tab', { name: 'Files', selected: true })).toBeVisible()
})

test('a question left open does not cover the sign-in page @once', async ({ page, context }) => {
  await page.goto('/')
  await login(page, 'correct horse')
  await button(await actions(page, 'Alpha'), 'Remove').click()
  await expect(sheet(page, 'Remove torrent?')).toBeVisible()
  await context.clearCookies()
  await expect(page.locator('#username')).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('says so when the address is blocked @once', async ({ page }) => {
  // Stubbed: a real block would also lock out the tests.
  await page.route('**/auth/login', (route) => route.fulfill({ status: 403, body: 'Your IP address has been banned' }))
  await page.goto('/')
  await login(page, 'whatever')
  await expect(page.getByRole('alert')).toContainText('Too many failed attempts')
})

test('says that logging out changes nothing where no password is asked @once', async ({ page }) => {
  await page.goto('/')
  await login(page, 'correct horse')
  await expect(row(page, 'Alpha')).toBeVisible()
  await page.evaluate(() => fetch('api/v2/app/setPreferences', { method: 'POST', body: new URLSearchParams({ json: '{"bypass_auth_subnet_whitelist_enabled":true}' }) }))
  await open(page, '/more')
  await button(page, 'Log out').click()
  await expect(page.getByText('qBittorrent asks for no password from this address')).toBeVisible()
})
