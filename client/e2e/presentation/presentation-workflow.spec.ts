import { test, expect } from '@playwright/test'
import { authStatePath, navigateTo, navigateToDetail, selectOption } from '../helpers'
import {
  snapshotMailbox,
  waitForNewMessageBySubject,
  getBody,
  getToAddresses,
  assertSentFromApp,
  assertEmailFooter,
} from '../mailpit'

// Thesis d000-0018 is in WRITING state and has an abstract. No other test finishes it, after which
// nobody could create a draft any more. presentation-management.spec.ts uses its seeded presentations.
// Roles: examiner (EXAMINER), supervisor (SUPERVISOR), student5 (STUDENT)
const THESIS_ID = '00000000-0000-4000-d000-000000000018'
const THESIS_URL = `/theses/${THESIS_ID}?phase=presentation`
const THESIS_TITLE = 'E2E Gap9: Presentation Management Test Thesis'
const LOCATION = 'Room 01.07.014, Garching Campus'

test.describe.serial('Presentation Workflow', () => {
  test('student can create a presentation draft for their thesis', async ({ browser }) => {
    const context = await browser.newContext({ storageState: authStatePath('student5') })
    const page = await context.newPage()

    await navigateTo(page, THESIS_URL)

    // Wait for thesis page to load
    await expect(page.getByRole('heading', { name: THESIS_TITLE })).toBeVisible({
      timeout: 30_000,
    })

    const section = page.getByRole('region', { name: 'Presentations', exact: true })
    await expect(section).toBeVisible({ timeout: 10_000 })
    await section.getByRole('button', { name: 'Create presentation draft' }).click()

    const dialog = page.getByRole('dialog', { name: 'Create presentation draft' })
    await expect(dialog).toBeVisible({ timeout: 5_000 })

    // The default is an intermediate presentation
    await selectOption(page, 'Type', /final/i)
    await selectOption(page, 'Language', /english/i)
    await dialog.getByLabel('Location').fill(LOCATION)

    // The email is only sent for a presentation in the future
    const date = new Date()
    date.setDate(date.getDate() + 30)
    const day = [date.getFullYear(), date.getMonth() + 1, date.getDate()]
      .map((part) => String(part).padStart(2, '0'))
      .join('-')
    await dialog.getByRole('combobox', { name: 'Date and time' }).fill(`${day} 14:00`)

    await dialog.getByRole('button', { name: 'Create draft' }).click()
    await expect(dialog).toBeHidden({ timeout: 15_000 })

    // Draft creation does NOT send emails — the email is sent when
    // the examiner schedules the draft (next test).
    await expect(
      section
        .getByRole('listitem')
        .filter({ hasText: LOCATION })
        .filter({ hasText: 'Draft' })
        .first(),
    ).toBeVisible({ timeout: 10_000 })

    await context.close()
  })

  test('student can start a draft from the list of all presentations', async ({ browser }) => {
    const context = await browser.newContext({ storageState: authStatePath('student5') })
    const page = await context.newPage()

    await navigateTo(page, '/presentations')
    await page.getByRole('button', { name: 'Create presentation draft' }).click({ timeout: 30_000 })

    const dialog = page.getByRole('dialog', { name: 'Create presentation draft' })
    await selectOption(page, 'Thesis', new RegExp(THESIS_TITLE))
    await expect(dialog.getByLabel('Location')).toBeVisible({ timeout: 15_000 })

    // Another draft would get in the way of the next test
    await dialog.getByRole('button', { name: 'Cancel' }).click()
    await expect(dialog).toBeHidden()

    await context.close()
  })

  test('examiner can schedule a presentation draft and email is sent', async ({ browser }) => {
    const context = await browser.newContext({ storageState: authStatePath('examiner') })
    const page = await context.newPage()

    const heading = page.getByRole('heading', { name: THESIS_TITLE })
    await navigateToDetail(page, THESIS_URL, heading)

    const section = page.getByRole('region', { name: 'Presentations', exact: true })
    await expect(section).toBeVisible({ timeout: 10_000 })

    // The test before always leaves a draft: another attempt starts with it again
    const openDialogButton = section.getByRole('button', { name: 'Schedule presentation' }).first()
    await expect(openDialogButton).toBeVisible({ timeout: 10_000 })

    // Snapshot mailbox BEFORE scheduling the presentation
    const beforeIds = await snapshotMailbox('student5@test.local')

    await openDialogButton.click()
    const scheduleDialog = page.getByRole('dialog', { name: 'Schedule presentation' })
    await expect(scheduleDialog).toBeVisible({ timeout: 15_000 })
    const scheduleButton = scheduleDialog.getByRole('button', { name: 'Schedule presentation' })

    // Wait for the answer of the server, so we know that the email was triggered.
    // Note: doRequest always appends "?<params>" so we don't anchor with $.
    const schedulePromise = page.waitForResponse(
      (resp) =>
        /\/v2\/theses\/[^/]+\/presentations\/[^/]+\/schedule(\?|$)/.test(resp.url()) &&
        resp.request().method() === 'POST',
      { timeout: 30_000 },
    )
    await scheduleButton.click()
    const scheduleResponse = await schedulePromise
    expect(scheduleResponse.ok(), 'Schedule POST should return 2xx').toBe(true)
    await expect(scheduleDialog).not.toBeVisible({ timeout: 15_000 })

    // The location tells it from the seeded scheduled presentation
    await expect(section.getByText(LOCATION).first()).toBeVisible({ timeout: 10_000 })

    // --- Email verification ---
    // Scheduling a PUBLIC presentation draft sends two emails to the student:
    // the private THESIS_PRESENTATION_SCHEDULED notification and the public
    // THESIS_PRESENTATION_INVITATION (student is primary recipient). Wait
    // specifically for the private one rather than the first arrival.
    const privateEmail = await waitForNewMessageBySubject(
      'student5@test.local',
      beforeIds,
      'New Presentation scheduled',
    )
    assertSentFromApp(privateEmail)
    assertEmailFooter(privateEmail)
    expect(getToAddresses(privateEmail)).toContain('student5@test.local')

    const body = getBody(privateEmail)
    expect(body, 'Should greet the student by first name').toContain('Student5')
    expect(body, 'Should contain the thesis title').toContain(THESIS_TITLE)
    expect(body, 'Should contain the presentation location').toContain('Room 01.07.014')
    expect(body, 'Should contain the presentation language').toContain('English')
    expect(body, 'Should contain a link to the thesis').toContain('/theses/')

    await context.close()
  })
})
