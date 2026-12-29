import { defineConfig, devices } from '@playwright/test'
import path from 'node:path'

/** Records the videos of the guides, see README.md. */
export default defineConfig({
  testDir: __dirname,
  workers: 1,
  retries: 0,
  timeout: 300_000,
  expect: { timeout: 15_000 },
  reporter: 'list',
  outputDir: path.join(__dirname, '..', '.walkthrough-artifacts'),
  use: { baseURL: process.env.CLIENT_URL ?? 'http://localhost:3100' },
  projects: [
    { name: 'setup', testDir: path.join(__dirname, '..', 'e2e'), testMatch: /.*\.setup\.ts/ },
    { name: 'demo-data', testMatch: 'demo-data.setup.ts', dependencies: ['setup'] },
    {
      name: 'record',
      testMatch: /.*\.video\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        // A session only works with the browser that logged in (see ../playwright.config.ts)
        userAgent: undefined,
        channel: 'chromium',
        // A recording has only the CSS pixels of an emulated screen. A real window with a higher density gives
        // 1920 × 1080 pixels for a page of 1280 × 720, so texts are sharp in full screen too. The window is
        // higher than the page because of the browser's own bars.
        viewport: null,
        deviceScaleFactor: undefined,
        launchOptions: { args: ['--force-device-scale-factor=1.5', '--window-size=1280,807'] },
        actionTimeout: 15_000,
      },
      dependencies: ['demo-data'],
    },
  ],
})
