import { api, harbour, until } from './server'
import { button, confirm, eventually, expect, expectNoSidewaysScroll, open, row, sheet, test } from './test'
import { makeTorrent } from './torrent'

const alpha = makeTorrent('Alpha', { size: 1000 })
const long = makeTorrent(`${'A.very.long.name.without.any.space.'.repeat(5)}and then some words`, { files: { [`${'deep'.repeat(40)}/${'file'.repeat(50)}.bin`]: 500 } })

for (const [colorScheme, lang, home] of [['light', 'en', 'Torrents'], ['dark', 'it', 'Torrent']] as const)
  test(`every screen opens from its address, ${colorScheme}, ${lang}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme })
    await api.post('clientdata/store', { data: JSON.stringify({ 'rivolo.lang': lang }) })
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1, name: home, exact: true })).toBeVisible()
    await api.add(long, { tags: 'x'.repeat(80), category: 'y'.repeat(80) })
    await api.post('rss/addFeed', { url: 'http://localhost:8080/fixtures/feed.xml', path: 'z'.repeat(90) })
    const torrent = ['general', 'files', 'trackers', 'peers', 'webseeds'].map((tab) => `/torrent/${long.hash}/${tab}`)
    const settings = ['', '/behavior', '/downloads', '/connection', '/speed', '/bittorrent', '/rss', '/web', '/advanced'].map((x) => `/settings${x}`)
    for (const path of ['/', ...torrent, '/search', '/rss', '/rss/rules', ...settings, '/creator', '/more', '/transfer', '/statistics', '/log', '/cookies', '/about', '/appearance']) {
      await page.goto(`/#${path}`)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(page.locator('main').getByText(/^(Loading|Caricamento)…$/)).toHaveCount(0)
      // A missing translation shows its key.
      expect(await page.locator('body').innerText()).not.toMatch(/\b(torrents|actions|detail|add|creator|search|rss|settings|system|common|chart)\.[a-zA-Z_]\w+/)
      await test.step(`no sideways scroll on ${path}`, () => expectNoSidewaysScroll(page))
    }
    await expect(page.locator('html')).toHaveAttribute('data-theme', colorScheme)
  })

test('an unknown address goes to the list', async ({ page }) => {
  await open(page, '/nowhere')
  await expect(page.getByRole('heading', { level: 1, name: 'Torrents' })).toBeVisible()
})

test('edits speed limits and switches to the alternative ones', async ({ page }) => {
  await open(page, '/transfer')
  await button(page, 'Edit limits').click()
  const limits = sheet(page, 'Speed limits')
  const normal = limits.getByRole('group', { name: 'Normal' })
  await normal.getByLabel(/^Download/).fill('lots')
  await expect(button(limits, 'Save')).toBeDisabled()
  await normal.getByLabel(/^Download/).fill('300')
  await limits.getByRole('group', { name: 'Alternative' }).getByLabel(/^Upload/).fill('20')
  await button(limits, 'Save').click()
  await eventually(() => api.prefs()).toMatchObject({ dl_limit: 300 * 1024, alt_up_limit: 20 * 1024 })
  await expect(page.getByText('Limited to 300 KiB/s')).toBeVisible()
  await page.getByRole('switch', { name: 'Alternative speed limits' }).click()
  await eventually(() => api.get('transfer/speedLimitsMode').then(Number)).toBe(1)
  await expect(page.getByText('Limited to 20.0 KiB/s').or(page.getByText('Limited to 20 KiB/s'))).toBeVisible()
})

test('pauses and resumes the session', async ({ page }) => {
  const paused = async () => (await api.get('sync/maindata')).server_state.session_state
  await open(page, '/more')
  await page.getByRole('button', { name: /^Pause session/ }).click()
  await eventually(paused).toBe(true)
  await expect(page).toHaveTitle(/^\[Paused\]/)
  await page.goto('/#/')
  await button(page, 'Resume').click()
  await eventually(paused).toBe(false)
})

test('shows statistics from the server', async ({ page }) => {
  await api.add(harbour, { stopped: false })
  await until(async () => (await api.torrent(harbour.hash))!.progress === 1)
  await open(page, '/statistics')
  for (const text of ['All-time download', 'Session waste', 'Read cache hits', 'Queued I/O jobs']) await expect(page.getByText(text)).toBeVisible()
})

test('searches the log and filters it by level @once', async ({ page }) => {
  // The log outlives the test, so this name must be new every time.
  const fresh = makeTorrent(`Logged ${Date.now()}`)
  await api.add(fresh)
  await open(page, '/log')
  await page.getByRole('searchbox', { name: 'Search the log' }).fill(fresh.name)
  const entry = page.locator('main').getByRole('listitem').filter({ hasText: `Added new torrent. Torrent: "${fresh.name}"` })
  await expect(entry).toBeVisible()
  const toggleNormal = async () => {
    await page.getByRole('button', { name: /^Levels/ }).click()
    await sheet(page, 'Levels').getByRole('switch', { name: 'Normal' }).click()
    await button(sheet(page, 'Levels'), 'Close').first().click()
  }
  await toggleNormal()
  await expect(page.getByText('Nothing matches')).toBeVisible()
  await toggleNormal()
  await expect(entry).toBeVisible()
})

test('adds, edits and deletes a cookie', async ({ page }) => {
  const cookies = () => api.get('app/cookies')
  await open(page, '/cookies')
  await button(page, 'Add cookie').last().click()
  let form = sheet(page, 'Add cookie')
  await button(form, 'Save').click()
  await expect(form.getByRole('alert')).toHaveCount(2)
  await form.getByLabel('Domain').fill('example.org')
  await form.getByLabel('Name').fill('session')
  await form.getByLabel('Value').fill('abc')
  await form.getByLabel('Expires').fill('2030-01-02T03:04')
  await button(form, 'Save').click()
  await eventually(cookies).toMatchObject([{ domain: 'example.org', name: 'session', value: 'abc', expirationDate: new Date('2030-01-02T03:04').getTime() / 1000 }])
  await page.getByRole('button', { name: /session/ }).click()
  form = sheet(page, 'Edit cookie')
  await form.getByLabel('Value').fill('caffè')
  await button(form, 'Save').click()
  await expect(form).toHaveCount(0)
  await page.getByRole('button', { name: /session/ }).click()
  await expect(form.getByLabel('Value')).toHaveValue('caffè')
  await button(form, 'Delete this cookie').click()
  await confirm(page, 'Delete cookie?', 'Delete')
  await eventually(cookies).toEqual([])
})

test('changes theme and language, and remembers them', async ({ page, browser }) => {
  await open(page, '/appearance')
  await button(page, 'Dark').click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await button(page, 'Italiano').click()
  await expect(page.getByRole('heading', { level: 1, name: 'Aspetto' })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'it')
  await eventually(async () => (await api.get('clientdata/load'))['rivolo.lang']).toBe('it')
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Aspetto' })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

  // The language follows the user to another browser, the theme does not.
  const other = await browser.newPage({ colorScheme: 'light' })
  await other.goto('/#/more')
  await expect(other.getByRole('heading', { level: 1, name: 'Altro' })).toBeVisible()
  await expect(other.locator('html')).toHaveAttribute('data-theme', 'light')
  await other.close()
})

test('hides a section from the menu', async ({ page }) => {
  await open(page, '/appearance')
  await page.getByRole('switch', { name: 'RSS' }).click()
  await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'RSS' })).toHaveCount(0)
})

test('says when the server is gone and recovers by itself @once', async ({ page, context }) => {
  await open(page)
  await context.setOffline(true)
  await expect(page.getByText('Connection lost, retrying…')).toBeVisible()
  await api.add(alpha)
  await context.setOffline(false)
  await expect(page.getByText('Connection lost, retrying…')).toHaveCount(0)
  await expect(row(page, 'Alpha')).toBeVisible()
})

test('goes on by itself after qBittorrent restarts @once', async ({ page }) => {
  const launched = async () => (await api.get('app/processInfo').catch(() => null))?.launch_time
  const before = await launched()
  await api.add(alpha)
  await open(page)
  await expect(row(page, 'Alpha')).toBeVisible()
  // Launch times are whole seconds: a restart within the same one could not be told apart.
  await until(async () => Date.now() / 1000 > before + 2)
  await api.post('app/shutdown')
  await until(async () => ![undefined, before].includes(await launched()), 25_000)
  await api.add(harbour)
  await expect(row(page, harbour.name)).toBeVisible()
  await expect(row(page, 'Alpha')).toBeVisible()
})

test('waits for a server that is not up yet @once', async ({ page }) => {
  await page.route('**/api/v2/**', (route) => route.abort())
  await page.goto('/')
  await expect(page.getByText('qBittorrent is not responding. Trying again…')).toBeVisible()
  await page.unroute('**/api/v2/**')
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible()
})

test('shuts qBittorrent down after asking, and notices when it is back @once', async ({ page }) => {
  await open(page, '/more')
  await button(page, 'Shut down qBittorrent').click()
  await confirm(page, 'Shut down qBittorrent?', 'Cancel')
  expect(await api.get('app/version')).toMatch(/^v5/)
  await button(page, 'Shut down qBittorrent').click()
  await confirm(page, 'Shut down qBittorrent?', 'Shut down qBittorrent')
  // The container starts it again on its own.
  await expect(page.getByText('qBittorrent is running again')).toBeVisible({ timeout: 25_000 })
  await button(page, 'Open').click()
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible()
})
