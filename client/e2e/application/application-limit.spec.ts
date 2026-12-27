import { test, expect, type Page, type Response } from '@playwright/test'
import { authStatePath, hideDevServerOverlay, navigateTo } from '../helpers'

// The DSA group and its open topic 3 (Anomaly Detection). No e2e test submits applications to DSA, and the
// maximum used here is far above any seeded student's count, so tests running in parallel are not blocked.
const DSA_GROUP_ID = '00000000-0000-4000-a000-000000000002'
const DSA_TOPIC_URL = '/topics/00000000-0000-4000-b000-000000000003'
const MAX_OPEN_APPLICATIONS = 20
const LIMIT_TEXT = `This research group accepts up to ${MAX_OPEN_APPLICATIONS} open applications per student.`
const COUNT_TEXT = new RegExp(
  `^You have \\d+ of ${MAX_OPEN_APPLICATIONS} open applications in this research group\\.$`,
)

const isLimitSave = (resp: Response) =>
  resp.url().includes('/research-group-settings/') &&
  resp.request().method() === 'POST' &&
  (resp.request().postData() ?? '').includes('applicationLimitSettings')

const limitSwitch = (page: Page) =>
  page.getByRole('switch', { name: 'Limit open applications per student' })

const maximumField = (page: Page) => page.getByLabel('Maximum open applications per student')

async function openApplicationSettings(page: Page) {
  await navigateTo(page, `/research-groups/${DSA_GROUP_ID}`)
  await hideDevServerOverlay(page)
  await expect(page.getByRole('heading', { name: 'Research group settings' })).toBeVisible({
    timeout: 30_000,
  })
  await expect(page.getByText('Limit open applications per student')).toBeVisible({
    timeout: 15_000,
  })
}

async function setLimitEnabled(page: Page, enabled: boolean) {
  if ((await limitSwitch(page).isChecked()) === enabled) {
    return
  }

  const savePromise = page.waitForResponse(isLimitSave, { timeout: 30_000 })
  await limitSwitch(page).click()
  expect((await savePromise).ok()).toBe(true)
  await expect(limitSwitch(page)).toBeChecked({ checked: enabled })
}

test.describe('Application limit', () => {
  test.use({ storageState: authStatePath('admin') })

  test('students see the limit of a research group on its topic page', async ({
    page,
    browser,
  }) => {
    test.setTimeout(120_000)

    // === Admin enables the limit and sets the maximum ===
    await openApplicationSettings(page)
    await setLimitEnabled(page, true)

    const maximumInput = maximumField(page)
    if ((await maximumInput.inputValue()) !== `${MAX_OPEN_APPLICATIONS}`) {
      const savePromise = page.waitForResponse(isLimitSave, { timeout: 30_000 })
      await maximumInput.fill(`${MAX_OPEN_APPLICATIONS}`)
      await page.getByRole('button', { name: 'Save maximum' }).click()
      expect((await savePromise).ok()).toBe(true)
    }

    // The setting survives a reload
    await openApplicationSettings(page)
    await expect(limitSwitch(page)).toBeChecked()
    await expect(maximumInput).toHaveValue(`${MAX_OPEN_APPLICATIONS}`)

    // === A logged-in student sees the limit and their own count ===
    const studentContext = await browser.newContext({ storageState: authStatePath('student') })
    const studentPage = await studentContext.newPage()
    await navigateTo(studentPage, DSA_TOPIC_URL)
    await expect(studentPage.getByText(LIMIT_TEXT)).toBeVisible({ timeout: 30_000 })
    await expect(studentPage.getByText(COUNT_TEXT)).toBeVisible()
    await expect(studentPage.getByRole('link', { name: 'Apply', exact: true })).toBeVisible()

    // === A visitor who is not logged in sees only the limit ===
    const anonymousContext = await browser.newContext({
      storageState: { cookies: [], origins: [] },
    })
    const anonymousPage = await anonymousContext.newPage()
    await navigateTo(anonymousPage, DSA_TOPIC_URL)
    await expect(anonymousPage.getByText(LIMIT_TEXT)).toBeVisible({ timeout: 30_000 })
    await expect(anonymousPage.getByText(/You have \d+ of/)).toHaveCount(0)
    await anonymousContext.close()

    // === Admin disables the limit again; the topic page no longer mentions it ===
    await openApplicationSettings(page)
    await setLimitEnabled(page, false)

    await navigateTo(studentPage, DSA_TOPIC_URL)
    await expect(studentPage.getByRole('link', { name: 'Apply', exact: true })).toBeVisible({
      timeout: 30_000,
    })
    await expect(studentPage.getByText(LIMIT_TEXT)).toHaveCount(0)
    await studentContext.close()
  })
})
