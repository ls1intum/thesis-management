import { test, expect, type Browser, type Page } from '@playwright/test'
import { authStatePath, navigateTo } from '../helpers'

// Seed topic 11 exists only for this spec, so pausing it does not affect other tests.
const topicId = '00000000-0000-4000-b000-000000000011'
const topicTitle = 'E2E Pause: Pausable Open Topic'

async function openTopicRow(page: Page) {
  await navigateTo(page, '/topics')
  await expect(page.getByRole('heading', { name: 'Manage topics', exact: true })).toBeVisible({
    timeout: 30_000,
  })

  const row = page.locator('tr').filter({ hasText: topicTitle }).first()
  await expect(row).toBeVisible({ timeout: 15_000 })

  return row
}

// Returns the IDs of the topics the search found, so a check does not depend on how fast the results render
async function searchLandingPage(page: Page): Promise<string[]> {
  await navigateTo(page, '/')
  await expect(page.getByRole('heading', { name: 'Find a thesis topic' })).toBeVisible({ timeout: 15_000 })

  const searchResponse = page.waitForResponse(
    (response) => response.url().includes('/v2/topics?') && response.url().includes('search=E2E'),
  )
  await page.getByRole('searchbox', { name: 'Search topics' }).fill('E2E Pause')
  const response = await searchResponse
  expect(response.ok()).toBe(true)
  const body = (await response.json()) as { content?: { topicId: string }[] }

  return (body.content ?? []).map((topic) => topic.topicId)
}

async function withStudentPage(browser: Browser, run: (page: Page) => Promise<void>) {
  const context = await browser.newContext({ storageState: authStatePath('student') })
  try {
    await run(await context.newPage())
  } finally {
    await context.close()
  }
}

test.describe.serial('Topic - Pause applications', () => {
  test.use({ storageState: authStatePath('examiner') })

  test('examiner pauses applications and students can no longer find or apply for the topic', async ({
    page,
    browser,
  }) => {
    test.setTimeout(90_000)

    const row = await openTopicRow(page)

    const openMenu = () =>
      row.getByRole('button', { name: `More actions for ${topicTitle}` }).click()
    const pauseItem = page.getByRole('menuitem', { name: 'Pause applications' })
    const resumeItem = page.getByRole('menuitem', { name: 'Resume applications' })

    // A retry may start with the topic still paused from the previous attempt
    await openMenu()
    await expect(pauseItem.or(resumeItem)).toBeVisible()
    if (await resumeItem.isVisible()) {
      await resumeItem.click()
      await expect(row.getByText(/^Paused/)).toBeHidden({ timeout: 10_000 })
      await openMenu()
    }

    await pauseItem.click()
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByRole('heading', { name: 'Pause applications' })).toBeVisible()
    await expect(dialog.getByText(/Paused topics are hidden from the topic list/)).toBeVisible()
    await expect(dialog.getByLabel('Resume date')).toBeVisible()
    await dialog.getByRole('button', { name: 'Pause applications' }).click()
    await expect(dialog).toBeHidden({ timeout: 10_000 })

    // Paused topics stay in the Open view of Manage topics, marked as paused
    await expect(row.getByText('Paused', { exact: true })).toBeVisible({ timeout: 10_000 })
    await openMenu()
    await expect(resumeItem).toBeVisible()
    await page.keyboard.press('Escape')

    await withStudentPage(browser, async (studentPage) => {
      expect(await searchLandingPage(studentPage)).not.toContain(topicId)
      await expect(studentPage.getByText(topicTitle)).toBeHidden()

      await navigateTo(studentPage, `/topics/${topicId}`)
      await expect(studentPage.getByRole('heading', { name: topicTitle })).toBeVisible({
        timeout: 15_000,
      })
      await expect(
        studentPage.getByText('This topic is not accepting new applications at the moment.'),
      ).toBeVisible()
      await expect(studentPage.getByRole('link', { name: 'Apply', exact: true })).toHaveCount(0)
    })
  })

  test('examiner resumes applications on the topic page and students see the topic again', async ({
    page,
    browser,
  }) => {
    test.setTimeout(90_000)

    await navigateTo(page, `/topics/${topicId}`)
    await expect(page.getByRole('heading', { name: topicTitle })).toBeVisible({ timeout: 15_000 })
    await expect(page.getByText('Applications are paused until they are resumed.')).toBeVisible()

    await page.getByRole('button', { name: 'Resume applications' }).click()
    await expect(page.getByRole('button', { name: 'Pause applications' })).toBeVisible({
      timeout: 10_000,
    })
    await expect(page.getByText('Applications are paused until they are resumed.')).toBeHidden()

    await withStudentPage(browser, async (studentPage) => {
      expect(await searchLandingPage(studentPage)).toContain(topicId)
      await expect(studentPage.getByText(topicTitle).first()).toBeVisible({ timeout: 10_000 })

      await navigateTo(studentPage, `/topics/${topicId}`)
      await expect(studentPage.getByRole('link', { name: 'Apply', exact: true })).toBeVisible({
        timeout: 15_000,
      })
    })
  })
})
