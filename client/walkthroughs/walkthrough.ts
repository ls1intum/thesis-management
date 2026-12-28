import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { authStatePath } from '../e2e/helpers'
import { Recorder } from './recorder'

interface Start {
  /** Who uses the application in the video. */
  role: Parameters<typeof authStatePath>[0]
  /** Address of the first page. */
  path: string
  /** Everything that has to happen before the first page opens. */
  prepare?: (page: Page) => Promise<unknown>
}

/** Records a video with the given file name. */
export function walkthrough(
  name: string,
  { role, path, prepare }: Start,
  steps: (video: Recorder, page: Page) => Promise<unknown>,
) {
  test.describe(() => {
    test.use({ storageState: authStatePath(role) })

    test(name, async ({ page }) => {
      await prepare?.(page)
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await page.waitForLoadState('networkidle')

      const video = new Recorder(page, name)
      await video.start()
      await steps(video, page)
      await video.finish()
    })
  })
}

/** Id of an entry in the seed data. */
export const seedId = (kind: string, number: number) =>
  `00000000-0000-4000-${kind}-${String(number).padStart(12, '0')}`
