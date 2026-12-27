import { test, expect } from '@playwright/test'
import { authStatePath, choosePerson, navigateTo, selectOption } from '../helpers'
import {
  snapshotMailbox,
  waitForNewMessages,
  getSubject,
  getBody,
  getToAddresses,
  assertSentFromApp,
  assertEmailFooter,
} from '../mailpit'

test.describe('Thesis Workflow - Examiner creates a thesis', () => {
  test.use({ storageState: authStatePath('examiner') })

  test('examiner can create a new thesis via the browse theses page', async ({ page }) => {
    test.setTimeout(120_000) // Extended timeout — form with server-side search fields

    await navigateTo(page, '/theses')
    await expect(page.getByRole('heading', { name: 'Browse theses', exact: true })).toBeVisible({
      timeout: 30_000,
    })

    await page.getByRole('button', { name: 'Create thesis' }).click()

    const dialog = page.getByRole('dialog', { name: 'Create thesis' })
    await expect(dialog).toBeVisible({ timeout: 5_000 })

    await dialog
      .getByRole('textbox', { name: 'Title' })
      .fill('E2E Test Thesis: Performance Analysis')
    await selectOption(page, 'Thesis type', /master/i)
    await selectOption(page, 'Language', /english/i)
    await choosePerson(dialog, 'Students', /student4/i)
    await choosePerson(dialog, 'Supervisors', /supervisor/i)
    await choosePerson(dialog, 'Examiner', /examiner/i)

    // Snapshot mailbox BEFORE creating the thesis
    const beforeIds = await snapshotMailbox('student4@test.local')

    await dialog.getByRole('button', { name: 'Create thesis' }).click()

    // Should navigate to the new thesis detail page
    await expect(page).toHaveURL(/\/theses\//, { timeout: 15_000 })
    await expect(
      page.getByRole('heading', { name: 'E2E Test Thesis: Performance Analysis' }),
    ).toBeVisible({ timeout: 15_000 })

    // --- Email verification ---
    // THESIS_CREATED is sent to the thesis students (THESIS_CREATED template)
    const newEmails = await waitForNewMessages('student4@test.local', beforeIds)
    expect(newEmails.length).toBeGreaterThanOrEqual(1)

    const creationEmail = newEmails.find((e) => getSubject(e) === 'Thesis Created')
    expect(creationEmail, 'Thesis creation email should be sent').toBeDefined()
    assertSentFromApp(creationEmail!)
    assertEmailFooter(creationEmail!)
    expect(getToAddresses(creationEmail!)).toContain('student4@test.local')

    // Body should contain: greeting, thesis title, examiner/supervisor/student names, and link
    const body = getBody(creationEmail!)
    expect(body, 'Should greet the student by first name').toContain('Student4')
    expect(body, 'Should contain the thesis title').toContain(
      'E2E Test Thesis: Performance Analysis',
    )
    expect(body, 'Should contain a link to the thesis').toContain('/theses/')
    // The template shows "Examiner:", "Supervisor:", "Student:" sections
    expect(body, 'Should mention the examiner name').toContain('Examiner')
    expect(body, 'Should reference proposal as next step').toContain('proposal')
  })
})

test.describe('Create thesis dialog - Examiner prefill displays head name (regression)', () => {
  // examiner2 is the head of the DSA group and is the only listed user in DSA,
  // so opening the dialog triggers the single-group prefill path
  // that the bug originally affected.
  test.use({ storageState: authStatePath('examiner2') })

  test('auto-prefilled examiner shows head name, not the raw user ID', async ({ page }) => {
    test.setTimeout(60_000)

    await navigateTo(page, '/theses')
    await expect(page.getByRole('heading', { name: 'Browse theses', exact: true })).toBeVisible({
      timeout: 30_000,
    })

    await page.getByRole('button', { name: 'Create thesis' }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible({ timeout: 5_000 })

    // Research group must be auto-prefilled — that's the trigger for the
    // examiner prefill we're verifying here.
    const researchGroup = dialog.getByRole('combobox', { name: 'Research group' })
    await expect(researchGroup).not.toHaveValue('', { timeout: 10_000 })

    // The head is shown by name, not by the raw user ID (the bug from #952)
    await expect(dialog.getByText(/Examiner2 User/)).toBeVisible({ timeout: 10_000 })
    await expect(dialog.getByText(/^[0-9a-f]{8}-[0-9a-f]{4}-/)).toHaveCount(0)
  })
})
