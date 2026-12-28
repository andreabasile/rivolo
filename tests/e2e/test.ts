import { expect, test as base, type Locator, type Page } from '@playwright/test'
import { BASE_URL, reset } from './server'

/** Fails if the page can be scrolled sideways. */
export const expectNoSidewaysScroll = (page: Page) =>
  expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), { message: 'horizontal page scroll' }).toBeLessThanOrEqual(0)

/** Starts every test from an empty qBittorrent, and fails it on page errors, outside requests or sideways scroll. */
export const test = base.extend<{ guard: void; phone: boolean }>({
  phone: async ({ viewport }, use) => use(viewport!.width < 1024),
  guard: [async ({ page }, use) => {
    await reset()
    const problems: string[] = []
    page.on('pageerror', (error) => problems.push(`page error: ${error.stack ?? error}`))
    page.on('request', (request) => {
      const url = new URL(request.url())
      if (url.protocol.startsWith('http') && url.origin !== new URL(BASE_URL).origin) problems.push(`outside request: ${url}`)
    })
    await use()
    expect(problems).toEqual([])
    if (page.url() !== 'about:blank') await expectNoSidewaysScroll(page)
  }, { auto: true }],
})
export { expect }
/** expect.poll() without its growing pauses, which add up over a whole run. */
export const eventually = <T>(read: () => T | Promise<T>) => expect.poll(read, { intervals: [50, 100] })

export async function open(page: Page, path = '/') {
  await page.goto(`/#${path}`)
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible()
}

/** The topmost sheet, or the one with this title. */
export const sheet = (page: Page, name?: string | RegExp) => (name ? page.getByRole('dialog', { name }) : page.getByRole('dialog').last())
/** The link that opens a torrent from the list; on phones it wraps the whole row. */
export const row = (page: Page, name: string) => page.locator('main a[href*="#/torrent/"]').filter({ hasText: name })
export const names = (page: Page) => page.locator('main a[href*="#/torrent/"]').evaluateAll((all) => all.map((a) => (a.querySelector('.name') ?? a).textContent!.trim()))
export const button = (where: Page | Locator, name: string | RegExp) => where.getByRole('button', { name, exact: true })

/** Opens the action sheet of a torrent in the list, optionally on one of its sections. */
export async function actions(page: Page, name: string, section?: string) {
  await button(page, `Actions for ${name}`).click()
  if (section) await sheet(page).getByRole('button', { name: new RegExp(`^${section}`) }).click()
  return sheet(page)
}
/** The filter panel: beside the list on desktop, in a sheet on phones. */
export async function filterPanel(page: Page, phone: boolean) {
  if (!phone) return page.getByRole('complementary', { name: 'Filters' })
  await page.getByRole('button', { name: /^Filters/ }).click()
  return sheet(page, 'Filters')
}
export const confirm = (page: Page, title: string | RegExp, choice: string) => button(sheet(page, title), choice).click()
