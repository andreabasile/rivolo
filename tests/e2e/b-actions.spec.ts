import { readFile } from 'node:fs/promises'
import { api, harbour, lighthouse, until } from './server'
import { actions, button, confirm, eventually, expect, open, row, sheet, test } from './test'
import { makeTorrent } from './torrent'

const alpha = makeTorrent('Alpha', { size: 1000, comment: 'first' })
const others = ['Beta', 'Gamma'].map((name) => makeTorrent(name, { size: 2000 }))
const get = async () => (await api.torrent(alpha.hash))!
const save = async (page: Parameters<typeof sheet>[0]) => {
  await button(sheet(page), 'Save').click()
  await expect(sheet(page)).toHaveCount(0)
}

test.describe('one torrent', () => {
  test.beforeEach(async ({ page }) => {
    await api.add(alpha)
    await open(page)
  })

  test('starts, force starts and stops', async ({ page }) => {
    await button(await actions(page, 'Alpha'), 'Start').click()
    await eventually(async () => (await get()).state).toBe('stalledDL')
    await expect(row(page, 'Alpha')).toBeVisible()
    await button(await actions(page, 'Alpha'), 'Force start').click()
    await eventually(async () => (await get()).state).toBe('forcedDL')
    await button(await actions(page, 'Alpha'), 'Stop').click()
    await eventually(async () => (await get()).state).toBe('stoppedDL')
  })

  test('sets category and tags, creating new ones', async ({ page }) => {
    let menu = await actions(page, 'Alpha', 'Category')
    await menu.getByRole('textbox').fill('films')
    await button(menu, 'Create “films”').click()
    await eventually(async () => (await get()).category).toBe('films')

    menu = await actions(page, 'Alpha', 'Tags')
    for (const tag of ['later', 'favourite']) {
      await menu.getByRole('textbox').fill(tag)
      await button(menu, `Create “${tag}”`).click()
      await expect(menu.getByRole('button', { name: tag, pressed: true })).toBeVisible()
    }
    await eventually(async () => (await get()).tags.split(', ').sort()).toEqual(['favourite', 'later'])
    await menu.getByRole('button', { name: 'later', pressed: true }).click()
    await eventually(async () => (await get()).tags).toBe('favourite')
  })

  test('Enter picks the category typed exactly, not one that contains it', async ({ page }) => {
    for (const category of ['all films', 'films', 'films/classics']) await api.post('torrents/createCategory', { category })
    await page.reload()
    const menu = await actions(page, 'Alpha', 'Category')
    await expect(button(menu, 'all films')).toBeVisible()
    await menu.getByRole('textbox').fill('films')
    await menu.getByRole('textbox').press('Enter')
    await eventually(async () => (await get()).category).toBe('films')
  })

  test('renames and comments', async ({ page }) => {
    const menu = await actions(page, 'Alpha', 'Name and comment')
    await expect(menu.getByLabel('Comment')).toHaveValue('first')
    await menu.getByLabel('Name', { exact: true }).fill('Alpha & <Omega> è')
    await menu.getByLabel('Comment').fill('second\nline')
    await save(page)
    await eventually(get).toMatchObject({ name: 'Alpha & <Omega> è', comment: 'second\nline' })
    await expect(row(page, 'Alpha & <Omega> è')).toBeVisible()
  })

  test('limits speed and sharing', async ({ page }) => {
    let menu = await actions(page, 'Alpha', 'Speed limits')
    await menu.getByLabel('Download').fill('100')
    await menu.getByLabel('Upload').fill('50')
    await save(page)
    await eventually(get).toMatchObject({ dl_limit: 100 * 1024, up_limit: 50 * 1024 })
    // Emptying a field takes the limit away.
    menu = await actions(page, 'Alpha', 'Speed limits')
    await expect(menu.getByLabel('Upload')).toHaveValue('50')
    await menu.getByLabel('Upload').fill('')
    await save(page)
    await eventually(async () => (await get()).up_limit).toBeLessThanOrEqual(0)

    menu = await actions(page, 'Alpha', 'Share limits')
    await button(menu, 'Custom').click()
    await button(menu, 'Save').click()
    await expect(menu.getByRole('alert')).toHaveText('Set at least one limit.')
    await menu.getByLabel('Ratio').fill('1.5')
    await menu.getByLabel('What to do').selectOption('Remove, keep files')
    await save(page)
    await eventually(get).toMatchObject({ ratio_limit: 1.5, seeding_time_limit: -1, share_limit_action: 'Remove' })
  })

  test('changes folder and automatic management', async ({ page }) => {
    let menu = await actions(page, 'Alpha', 'Location')
    await menu.getByLabel('Save files in').fill('/downloads/elsewhere')
    await save(page)
    await eventually(async () => (await get()).save_path).toBe('/downloads/elsewhere')
    menu = await actions(page, 'Alpha', 'Location')
    await menu.getByRole('switch', { name: 'Automatic management' }).click()
    await button(menu, 'Save').click()
    await confirm(page, 'Turn on automatic management?', 'Turn on')
    await eventually(get).toMatchObject({ auto_tmm: true, save_path: '/downloads' })
  })

  test('sets sequential download and rechecks after asking', async ({ page }) => {
    const menu = await actions(page, 'Alpha', 'Advanced')
    await menu.getByRole('switch', { name: 'Sequential download' }).click()
    await eventually(async () => (await get()).seq_dl).toBe(true)
    await menu.getByRole('switch', { name: 'First and last pieces first' }).click()
    await eventually(async () => (await get()).f_l_piece_prio).toBe(true)
    await menu.getByRole('button', { name: 'Force recheck' }).click()
    const request = page.waitForResponse('**/torrents/recheck')
    await confirm(page, 'Recheck torrent?', 'Force recheck')
    expect((await request).ok()).toBe(true)
  })

  test('copies the magnet link and exports the torrent', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await (await actions(page, 'Alpha', 'Copy or export')).getByRole('button', { name: 'Magnet link' }).click()
    await eventually(() => page.evaluate(() => navigator.clipboard.readText())).toContain(alpha.hash)
    const menu = await actions(page, 'Alpha', 'Copy or export')
    const [download] = await Promise.all([page.waitForEvent('download'), button(menu, 'Export .torrent').click()])
    expect(download.suggestedFilename()).toBe('Alpha.torrent')
    expect((await readFile(await download.path())).includes('4:name5:Alpha')).toBe(true)
  })
})

test('reorders the queue', async ({ page }) => {
  await api.setPrefs({ queueing_enabled: true, max_active_downloads: 1 })
  for (const x of [alpha, ...others]) await api.add(x)
  await open(page)
  const order = async () => (await api.torrents()).sort((a, b) => a.priority - b.priority).map((x) => x.name)
  await eventually(order).toEqual(['Alpha', 'Beta', 'Gamma'])
  const menu = await actions(page, 'Gamma', 'Queue')
  await button(menu, 'Move to top').click()
  await eventually(order).toEqual(['Gamma', 'Alpha', 'Beta'])
  await expect(menu).toContainText('Position 1')
  await button(menu, 'Move down').click()
  await eventually(order).toEqual(['Alpha', 'Gamma', 'Beta'])
})

test('removes torrents, keeping or deleting their files', async ({ page }) => {
  for (const x of [harbour, lighthouse]) await api.add(x, { stopped: false })
  await until(async () => (await api.torrents()).every((x) => x.progress === 1))
  await open(page)

  await button(await actions(page, harbour.name), 'Remove').click()
  await expect(sheet(page, 'Remove torrent?').getByRole('switch')).not.toBeChecked()
  await confirm(page, 'Remove torrent?', 'Remove')
  await expect(row(page, harbour.name)).toHaveCount(0)
  expect(await api.dir('/downloads')).toContain(harbour.name)

  await button(await actions(page, lighthouse.name), 'Remove').click()
  await sheet(page, 'Remove torrent?').getByRole('switch', { name: 'Also delete the downloaded files' }).click()
  await confirm(page, 'Remove torrent?', 'Remove')
  await expect(row(page, lighthouse.name)).toHaveCount(0)
  await eventually(() => api.dir('/downloads')).not.toContain(lighthouse.name)
  expect(await api.torrents()).toEqual([])
})
