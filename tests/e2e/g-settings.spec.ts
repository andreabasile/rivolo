import type { Page } from '@playwright/test'
import { api } from './server'
import { button, confirm, eventually, expect, open, sheet, test } from './test'

const section = async (page: Page, id: string) => {
  await open(page, `/settings/${id}`)
  await expect(page.locator('main [id^=set-]').first()).toBeVisible()
}
const entry = (page: Page, key: string) => page.locator(`#set-${key}`)
const save = (page: Page) => button(page, 'Save').click()
/** Closes the message too, so the next save waits for its own. */
const saved = async (page: Page) => {
  const message = page.locator('.toast', { hasText: 'Settings saved' })
  await message.getByRole('button', { name: 'Close' }).click()
  await expect(message).toHaveCount(0)
}

test('saves a switch, numbers with units, text and a schedule', async ({ page }) => {
  await section(page, 'speed')
  await entry(page, 'dl_limit').getByRole('textbox').or(entry(page, 'dl_limit').getByRole('spinbutton')).fill('250')
  await entry(page, 'scheduler_enabled').getByRole('switch').click()
  await entry(page, 'schedule_from_hour').locator('input').fill('07:45')
  await entry(page, 'scheduler_days').getByRole('combobox').selectOption({ index: 1 })
  await expect(page.getByText('4 unsaved changes')).toBeVisible()
  await save(page)
  await saved(page)
  expect(await api.prefs()).toMatchObject({ dl_limit: 250 * 1024, scheduler_enabled: true, schedule_from_hour: 7, schedule_from_min: 45, scheduler_days: 1 })

  await section(page, 'behavior')
  await entry(page, 'app_instance_name').getByRole('textbox').fill('Attic')
  await save(page)
  await saved(page)
  await expect(page).toHaveTitle(/Attic/)
  expect((await api.prefs()).app_instance_name).toBe('Attic')
})

test('empties a number for "no limit" and refuses a wrong one', async ({ page }) => {
  await section(page, 'connection')
  const field = entry(page, 'max_connec').getByRole('textbox').or(entry(page, 'max_connec').getByRole('spinbutton'))
  await field.fill('0')
  await expect(entry(page, 'max_connec').getByRole('alert')).toHaveText('1 or more')
  await save(page)
  expect((await api.prefs()).max_connec).toBe(500)
  await field.fill('')
  await save(page)
  await saved(page)
  expect((await api.prefs()).max_connec).toBe(-1)
})

test('adds a watched folder', async ({ page }) => {
  await section(page, 'downloads')
  const folders = entry(page, 'scan_dirs')
  await button(folders, 'Add folder').click()
  await folders.getByRole('textbox').or(folders.getByRole('combobox')).first().fill('/downloads/inbox')
  await save(page)
  await saved(page)
  expect(Object.keys((await api.prefs()).scan_dirs)).toEqual(['/downloads/inbox'])
})

test('says which values qBittorrent did not accept', async ({ page }) => {
  await section(page, 'connection')
  await entry(page, 'banned_IPs').getByRole('textbox').fill('203.0.113.9\nnot an address')
  await save(page)
  await expect(sheet(page, 'Some values were not accepted')).toContainText('203.0.113.9')
  expect((await api.prefs()).banned_IPs).toBe('203.0.113.9')
})

test('keeps the edits and shows the reason when qBittorrent refuses to save @once', async ({ page }) => {
  await section(page, 'behavior')
  await entry(page, 'app_instance_name').getByRole('textbox').fill('Attic')
  await page.route('**/app/setPreferences', (route) => route.fulfill({ status: 400, body: 'Broken on purpose' }))
  await save(page)
  await expect(page.getByRole('alert').filter({ hasText: 'Broken on purpose' })).toBeVisible()
  await expect(entry(page, 'app_instance_name').getByRole('textbox')).toHaveValue('Attic')
  await button(page, 'Discard').click()
  await expect(entry(page, 'app_instance_name').getByRole('textbox')).toHaveValue('')
})

test('keeps what is typed while a slow save is under way', async ({ page }) => {
  await section(page, 'behavior')
  const field = entry(page, 'app_instance_name').getByRole('textbox')
  let release = () => {}
  const held = new Promise<void>((done) => (release = done))
  await page.route('**/app/setPreferences', async (route) => {
    await held
    await route.continue()
  })
  await field.fill('Attic')
  const sent = page.waitForRequest('**/app/setPreferences')
  await save(page)
  await sent
  await field.fill('Attic two')
  release()
  await eventually(async () => (await api.prefs()).app_instance_name).toBe('Attic')
  await expect(button(page, 'Save')).toBeEnabled()
  await expect(field).toHaveValue('Attic two')
  await save(page)
  await eventually(async () => (await api.prefs()).app_instance_name).toBe('Attic two')
})

test('asks before leaving with unsaved changes', async ({ page }) => {
  await section(page, 'behavior')
  await entry(page, 'app_instance_name').getByRole('textbox').fill('Attic')
  const leave = () => page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Torrents' }).click()
  await leave()
  await confirm(page, 'Discard changes?', 'Cancel')
  await expect(entry(page, 'app_instance_name').getByRole('textbox')).toHaveValue('Attic')
  await leave()
  await confirm(page, 'Discard changes?', 'Discard')
  await expect(page.getByRole('heading', { level: 1, name: 'Torrents' })).toBeVisible()
  expect((await api.prefs()).app_instance_name).toBe('')
})

test('finds a setting by name', async ({ page }) => {
  await open(page, '/settings')
  await page.getByRole('searchbox', { name: 'Search settings' }).fill('resume data')
  await expect(entry(page, 'save_resume_data_interval')).toBeVisible()
  await expect(entry(page, 'dl_limit')).toHaveCount(0)
  await page.getByRole('searchbox', { name: 'Search settings' }).fill('zzzz')
  await expect(page.locator('[id^=set-]')).toHaveCount(0)
})

test('warns before a change that can lock you out', async ({ page }) => {
  await section(page, 'web')
  await entry(page, 'web_ui_port').getByRole('textbox').or(entry(page, 'web_ui_port').getByRole('spinbutton')).fill('8099')
  await save(page)
  await confirm(page, 'You could lose access', 'Cancel')
  expect((await api.prefs()).web_ui_port).toBe(8080)
  await button(page, 'Discard').click()
  await entry(page, 'web_ui_password').locator('input').fill('short')
  await expect(entry(page, 'web_ui_password').getByRole('alert')).toHaveText('At least 6 characters')
  await button(page, 'Discard').click()
})
