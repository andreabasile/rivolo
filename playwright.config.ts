import { existsSync } from 'node:fs'
import { chromium, defineConfig } from '@playwright/test'
import { BASE_URL } from './tests/e2e/server'

// The system Chrome is used where Playwright's own browser has not been downloaded.
const channel = existsSync(chromium.executablePath()) ? undefined : 'chrome'

// Tests marked @network need the real BitTorrent network: E2E_NETWORK=1 npm run e2e -- --grep @network
const skipped = process.env.E2E_NETWORK ? [] : [/@network/]

export default defineConfig({
  testDir: 'tests/e2e',
  globalSetup: './tests/e2e/global-setup.ts',
  // Every test shares, and first empties, the same qBittorrent.
  workers: 1,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  timeout: 30_000,
  expect: { timeout: 8000 },
  outputDir: '.dev/e2e-results',
  use: { baseURL: BASE_URL, channel, locale: 'en-US', trace: process.env.CI ? 'retain-on-failure' : 'off', screenshot: 'only-on-failure', actionTimeout: 8000 },
  projects: [
    { name: 'phone', grepInvert: skipped, use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
    // @once: nothing in the test depends on the layout, so the phone run is enough.
    { name: 'desktop', grepInvert: [...skipped, /@once/], use: { viewport: { width: 1440, height: 900 } } },
  ],
})
