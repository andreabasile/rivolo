import { api, type Torrent } from './server'
import { button, confirm, eventually, expect, filterPanel, names, open, row, sheet, test } from './test'
import { makeTorrent } from './torrent'

const alpha = makeTorrent('Alpha', { size: 1000, trackers: ['http://localhost:9/announce'] })
const beta = makeTorrent('Beta', { size: 3000, trackers: ['http://localhost:9/announce'] })
const gamma = makeTorrent('Gamma', { size: 2000 })
const states = async () => (await api.torrents()).map((x) => x.state)

test.describe('three torrents', () => {
  test.beforeEach(async ({ page }) => {
    await api.post('torrents/createCategory', { category: 'films' })
    await api.post('torrents/createCategory', { category: 'films/classics' })
    await api.add(alpha, { category: 'films', tags: 'favourite' })
    await api.add(beta, { category: 'films/classics' })
    await api.add(gamma)
    await open(page)
    await expect(row(page, 'Alpha')).toBeVisible()
  })

  test('filters by category, tag, tracker and status', async ({ page, phone }) => {
    await api.post('torrents/start', { hashes: gamma.hash })
    // A chip above the list on phones, a row of the panel on desktop.
    await page.getByRole('button', { name: /^Stopped/ }).click()
    await eventually(async () => (await names(page)).sort()).toEqual(['Alpha', 'Beta'])
    await page.getByRole('button', { name: /^All/ }).first().click()

    const panel = await filterPanel(page, phone)
    const pick = (name: string) => button(panel, name).click()
    const count = (name: string) => panel.getByRole('listitem').filter({ has: button(page, name) }).locator('.count')

    await expect(count('films')).toHaveText('2')
    await expect(count('localhost')).toHaveText('2')
    await pick('films')
    await eventually(() => names(page)).toHaveLength(2)
    await pick('classics')
    await eventually(() => names(page)).toEqual(['Beta'])
    await pick('classics')
    await pick('favourite')
    await eventually(() => names(page)).toEqual(['Alpha'])
    await pick('favourite')
    await pick('Trackerless')
    await eventually(() => names(page)).toEqual(['Gamma'])
    await pick('films')
    if (phone) await button(panel, 'Show 0 torrents').click()
    await expect(page.getByRole('heading', { name: 'No matching torrents' })).toBeVisible()
    await button(page, 'Clear filters').last().click()
    await eventually(() => names(page)).toHaveLength(3)
  })

  test('searches by text and regular expression', async ({ page, phone }) => {
    if (phone) await button(page, 'Filter this list').click()
    const search = page.getByRole('searchbox', { name: 'Filter this list' })
    await search.fill('ALPH')
    await eventually(() => names(page)).toEqual(['Alpha'])
    await button(page, 'Regular expression').click()
    await search.fill('^(alpha|gam)')
    await eventually(async () => (await names(page)).sort()).toEqual(['Alpha', 'Gamma'])
    await search.fill('(')
    await expect(page.getByRole('alert')).toHaveText('This regular expression is not valid')
    await page.getByRole('combobox', { name: 'Filter by' }).selectOption('Info hash v1')
    await search.fill(gamma.hash)
    await eventually(() => names(page)).toEqual(['Gamma'])
  })

  test('sorts, and remembers it after a reload', async ({ page, phone }) => {
    if (phone) {
      await page.getByRole('button', { name: /^Sort, now by/ }).click()
      await sheet(page).getByRole('radio', { name: 'Size', exact: true }).check()
      await button(sheet(page), 'Descending').click()
      await button(sheet(page), 'Close').click()
    } else {
      // The first click sorts by size, the second turns the order around.
      const size = button(page.getByRole('table'), 'Size')
      await size.click()
      await eventually(() => names(page)).toEqual(['Alpha', 'Gamma', 'Beta'])
      await size.click()
    }
    await eventually(() => names(page)).toEqual(['Beta', 'Gamma', 'Alpha'])
    await page.reload()
    await eventually(() => names(page)).toEqual(['Beta', 'Gamma', 'Alpha'])
  })

  test('selects several torrents and starts, stops and removes them', async ({ page, phone }) => {
    if (phone) {
      await button(page, 'More').click()
      await button(sheet(page), 'Select torrents').click()
      await page.getByRole('checkbox', { name: /Alpha/ }).click()
    } else await page.getByRole('checkbox', { name: 'Select Alpha' }).click()
    const bar = page.getByRole('toolbar')
    await expect(bar).toHaveAccessibleName('1 selected')
    await button(page, 'Select all').click()
    await expect(bar).toHaveAccessibleName('3 selected')
    await button(bar, 'Start').click()
    await eventually(async () => (await states()).some((x) => x.startsWith('stopped'))).toBe(false)
    await button(bar, 'Stop').click()
    await eventually(states).toEqual(['stoppedDL', 'stoppedDL', 'stoppedDL'])

    // Everything but Alpha.
    await button(page, 'Invert').click()
    if (phone) await page.getByRole('checkbox', { name: /Alpha/ }).click()
    else await page.getByRole('checkbox', { name: 'Select Alpha' }).click()
    await button(page, 'Invert').click()
    await expect(bar).toHaveAccessibleName('2 selected')
    await button(bar, 'Remove').click()
    await expect(sheet(page)).toContainText('Beta')
    await confirm(page, 'Remove 2 torrents?', 'Remove')
    await eventually(async () => (await api.torrents()).map((x) => x.name)).toEqual(['Alpha'])
    await eventually(() => names(page)).toEqual(['Alpha'])
  })

  test('starts and stops everything after asking', async ({ page }) => {
    const all = async (label: string, title: string) => {
      await button(page, 'More').click()
      await button(sheet(page), label).click()
      await confirm(page, title, label)
    }
    await all('Start all', 'Start all torrents?')
    await eventually(async () => (await states()).some((x) => x.startsWith('stopped'))).toBe(false)
    await all('Stop all', 'Stop all torrents?')
    await eventually(states).toEqual(['stoppedDL', 'stoppedDL', 'stoppedDL'])
  })

  test('acts on a filter: stops its torrents and removes a tracker everywhere', async ({ page, phone }) => {
    await api.post('torrents/start', { hashes: 'all' })
    let panel = await filterPanel(page, phone)
    const menu = async (name: string) => {
      if (await button(panel, name).getAttribute('aria-pressed') !== 'true') await button(panel, name).click()
      await button(panel, `Actions for ${name}`).click()
    }
    await menu('films')
    await button(sheet(page, 'films'), 'Stop').click()
    await eventually(async () => (await api.torrents()).filter((x) => x.state === 'stoppedDL').map((x) => x.name).sort()).toEqual(['Alpha', 'Beta'])
    await menu('localhost')
    await button(sheet(page, 'localhost'), 'Remove from all torrents').click()
    await confirm(page, 'Remove tracker localhost?', 'Remove')
    await eventually(async () => (await api.torrents()).map((x: Torrent) => x.trackers_count)).toEqual([0, 0, 0])
  })
})

test('a category deleted elsewhere never widens what its menu acts on', async ({ page, phone }) => {
  await api.post('torrents/createCategory', { category: 'films' })
  await api.add(alpha, { category: 'films' })
  await api.add(gamma, { stopped: false })
  await open(page)
  const panel = await filterPanel(page, phone)
  const openMenu = async () => {
    await button(panel, 'films').click()
    await button(panel, 'Actions for films').click()
  }
  await openMenu()
  await expect(sheet(page, 'films')).toContainText('On the 1 torrent listed')
  await api.post('torrents/removeCategories', { categories: 'films' })
  await expect(sheet(page, 'films')).toHaveCount(0)
  expect((await api.torrent(gamma.hash))!.state).toBe('stalledDL')

  // The same while the question about removing is already open.
  await api.post('torrents/createCategory', { category: 'films' })
  await api.post('torrents/setCategory', { hashes: alpha.hash, category: 'films' })
  await openMenu()
  await button(sheet(page, 'films'), 'Remove torrents').click()
  await expect(sheet(page, 'Remove torrent?')).toContainText('Alpha')
  await api.post('torrents/removeCategories', { categories: 'films' })
  await expect(page.getByRole('button', { name: 'films', exact: true, includeHidden: true })).toHaveCount(0)
  await confirm(page, 'Remove torrent?', 'Remove')
  await eventually(async () => (await api.torrents()).map((x) => x.name)).toEqual(['Gamma'])
})

test('manages categories and tags', async ({ page, phone }) => {
  await open(page)
  const panel = await filterPanel(page, phone)
  await button(panel, 'New category').click()
  let form = sheet(page, 'New category')
  await button(form, 'Add').click()
  await expect(form.getByRole('alert')).toBeVisible()
  await form.getByLabel('Name').fill('books')
  await form.getByLabel('Save path').fill('/downloads/books')
  await button(form, 'Add').click()
  await eventually(async () => (await api.get('torrents/categories')).books?.savePath).toBe('/downloads/books')

  await button(panel, 'books').click()
  await button(panel, 'Actions for books').click()
  await button(sheet(page, 'books'), 'New subcategory').click()
  form = sheet(page, 'New category')
  await form.getByLabel('Name').fill('books/poetry')
  await button(form, 'Add').click()
  await expect(button(panel, 'poetry')).toBeVisible()

  await button(panel, 'Actions for books').click()
  await button(sheet(page, 'books'), 'Edit category').click()
  form = sheet(page, 'Edit category')
  await form.getByLabel('Save path').fill('/downloads/library')
  await button(form, 'Save').click()
  await eventually(async () => (await api.get('torrents/categories')).books.savePath).toBe('/downloads/library')

  await button(panel, 'New tag').click()
  await sheet(page, 'New tag').getByRole('textbox').fill('later, someday')
  await button(sheet(page, 'New tag'), 'Add').click()
  await eventually(() => api.get('torrents/tags')).toEqual(['later', 'someday'])

  await button(panel, 'Remove 2 unused').first().click()
  await confirm(page, 'Remove unused categories?', 'Remove')
  await eventually(() => api.get('torrents/categories')).toEqual({})
  await expect(button(panel, 'Remove 2 unused')).toHaveCount(1)
  await button(panel, 'Remove 2 unused').click()
  await confirm(page, 'Remove unused tags?', 'Remove')
  await eventually(() => api.get('torrents/tags')).toEqual([])
})

test('browser back closes a sheet before leaving the page', async ({ page }) => {
  await api.add(alpha)
  await open(page, '/more')
  await open(page)
  await button(page, 'Actions for Alpha').click()
  await expect(sheet(page, 'Alpha')).toBeVisible()
  await page.goBack()
  await expect(sheet(page)).toHaveCount(0)
  await expect(button(page, 'Actions for Alpha')).toBeFocused()
  await expect(page.getByRole('heading', { level: 1, name: 'Torrents' })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1, name: 'More' })).toBeVisible()
})

test('an empty list offers to add a torrent', async ({ page }) => {
  await open(page)
  await page.locator('main').getByRole('button', { name: 'Add torrent' }).last().click()
  await expect(sheet(page, 'Add torrents')).toBeVisible()
})

test('stays light with 2000 torrents', async ({ page, phone }) => {
  await api.add(alpha)
  const [sample] = await api.torrents()
  const torrents = Object.fromEntries(Array.from({ length: 2000 }, (_, i) => [String(i).padStart(40, '0'), { ...sample, name: `Torrent ${i}`, added_on: 2000 - i }]))
  // The only stubbed list: creating this many real torrents would take most of the run.
  await page.route('**/sync/maindata*', async (route) => {
    const response = await route.fetch()
    const data = await response.json()
    await route.fulfill({ response, json: { ...data, torrents: data.full_update ? torrents : {}, torrents_removed: [] } })
  })
  await open(page)
  await expect(row(page, 'Torrent 0')).toBeVisible()
  expect(await page.locator('main a[href*="#/torrent/"]').count()).toBeLessThan(100)
  if (phone) await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  else await page.getByRole('region', { name: 'Torrents' }).evaluate((el) => el.scrollTo(0, el.scrollHeight))
  await expect(row(page, 'Torrent 1999')).toBeInViewport()
})

test.describe('desktop table', () => {
  test.skip(({ viewport }) => viewport!.width < 1024, 'the table exists on large screens only')

  test('chooses columns, and remembers them', async ({ page }) => {
    await api.add(alpha, { category: 'films' })
    await open(page)
    await expect(page.getByRole('columnheader', { name: 'Save path' })).toHaveCount(0)
    await button(page, 'Columns').click()
    await sheet(page, 'Columns').getByRole('checkbox', { name: 'Save path', exact: true }).click()
    await button(sheet(page, 'Columns'), 'Close').last().click()
    await expect(page.getByRole('cell', { name: '/downloads', exact: true })).toBeVisible()
    await page.reload()
    await expect(page.getByRole('cell', { name: '/downloads', exact: true })).toBeVisible()
  })

  test('selects with modifier keys, and Shift+Delete preselects the files', async ({ page }) => {
    for (const x of [alpha, beta, gamma]) await api.add(x)
    await open(page)
    const size = (name: string) => page.getByRole('row').filter({ hasText: name }).locator('[data-col=size]')
    await size('Alpha').click()
    await size('Gamma').click({ modifiers: ['ControlOrMeta'] })
    await expect(page.getByRole('row', { selected: true })).toHaveCount(2)
    await page.keyboard.press('Shift+Delete')
    await expect(sheet(page, 'Remove 2 torrents?').getByRole('switch', { name: 'Also delete the downloaded files' })).toBeChecked()
    await confirm(page, 'Remove 2 torrents?', 'Cancel')
    expect(await api.torrents()).toHaveLength(3)
    await page.keyboard.press('Escape')
    await expect(page.getByRole('row', { selected: true })).toHaveCount(0)
  })
})
