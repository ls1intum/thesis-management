import { test, expect, type Locator, type Page, type Response } from '@playwright/test'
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

async function openApplicationSettingsCard(page: Page): Promise<Locator> {
  await navigateTo(page, `/research-groups/${DSA_GROUP_ID}`)
  await hideDevServerOverlay(page)
  await expect(page.getByRole('heading', { name: 'Research Group Settings' })).toBeVisible({
    timeout: 30_000,
  })
  const card = page.locator('.mantine-Card-root').filter({ hasText: 'Application Settings' })
  await expect(card.getByText('Limit open applications per student')).toBeVisible({
    timeout: 15_000,
  })
  return card
}

async function setLimitEnabled(page: Page, card: Locator, enabled: boolean) {
  const switchName = 'Limit open applications per student'
  const input = card.getByRole('switch', { name: switchName })
  if ((await input.isChecked()) === enabled) {
    return
  }

  // Mantine hides the switch input; click its visible track like the other settings specs do.
  const savePromise = page.waitForResponse(isLimitSave, { timeout: 30_000 })
  await card
    .locator('.mantine-Switch-root')
    .filter({ has: page.getByRole('switch', { name: switchName }) })
    .locator('.mantine-Switch-track')
    .click()
  expect((await savePromise).ok()).toBe(true)
  await expect(input).toBeChecked({ checked: enabled })
}

test.describe('Application limit', () => {
  test.use({ storageState: authStatePath('admin') })

  test('students see the limit of a research group on its topic page', async ({
    page,
    browser,
  }) => {
    test.setTimeout(120_000)

    // === Admin enables the limit and sets the maximum ===
    let card = await openApplicationSettingsCard(page)
    await setLimitEnabled(page, card, true)

    const maximumInput = card.getByRole('textbox', {
      name: 'Maximum open applications per student',
    })
    if ((await maximumInput.inputValue()) !== `${MAX_OPEN_APPLICATIONS}`) {
      const savePromise = page.waitForResponse(isLimitSave, { timeout: 30_000 })
      await maximumInput.fill(`${MAX_OPEN_APPLICATIONS}`)
      expect((await savePromise).ok()).toBe(true)
    }

    // The setting survives a reload
    card = await openApplicationSettingsCard(page)
    await expect(
      card.getByRole('switch', { name: 'Limit open applications per student' }),
    ).toBeChecked()
    await expect(
      card.getByRole('textbox', { name: 'Maximum open applications per student' }),
    ).toHaveValue(`${MAX_OPEN_APPLICATIONS}`)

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
    card = await openApplicationSettingsCard(page)
    await setLimitEnabled(page, card, false)

    await navigateTo(studentPage, DSA_TOPIC_URL)
    await expect(studentPage.getByRole('link', { name: 'Apply', exact: true })).toBeVisible({
      timeout: 30_000,
    })
    await expect(studentPage.getByText(LIMIT_TEXT)).toHaveCount(0)
    await studentContext.close()
  })
})
