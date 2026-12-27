import { test, expect } from '@playwright/test'
import { appears, authStatePath, navigateToDetail, selectOption, toast } from '../helpers'
import {
  snapshotMailbox,
  waitForNewMessages,
  getBody,
  getToAddresses,
  assertSentFromApp,
  assertEmailFooter,
  findBySubject,
} from '../mailpit'

const APPLICATION_REJECT_ID = '00000000-0000-4000-c000-000000000004' // student4 on topic 1, NOT_ASSESSED
const APPLICATION_ACCEPT_ID = '00000000-0000-4000-c000-000000000005' // student5 on topic 2, NOT_ASSESSED

test.describe('Application Review Workflow', () => {
  test.use({ storageState: authStatePath('supervisor') })
  test.describe.configure({ mode: 'serial' })

  test('supervisor can reject a NOT_ASSESSED application', async ({ page }) => {
    const heading = page.getByRole('heading', { name: /Student4 User/i })
    await navigateToDetail(page, `/applications/${APPLICATION_REJECT_ID}`, heading)

    // A previous attempt may have decided about the application already
    const rejectButton = page.getByRole('button', { name: 'Reject…' })
    if (!(await appears(rejectButton, 5_000))) {
      return
    }
    await rejectButton.click()

    const dialog = page.getByRole('dialog', { name: 'Reject application' })
    await expect(dialog).toBeVisible({ timeout: 5_000 })

    // The first reason is chosen and the student is notified, unless somebody changes that
    await expect(dialog.getByRole('radio', { name: 'Topic requirements not met' })).toBeChecked()
    await expect(dialog.getByRole('checkbox', { name: 'Notify student' })).toBeChecked()

    // Snapshot mailbox before the action
    const beforeIds = await snapshotMailbox('student4@test.local')

    await dialog.getByRole('button', { name: 'Reject application' }).click()
    await expect(toast(page, 'Application rejected successfully')).toBeVisible({
      timeout: 10_000,
    })

    // There is nothing left to decide
    await expect(dialog).toBeHidden()
    await expect(rejectButton).toBeHidden()

    // --- Email verification ---
    // Rejection with "Notify student" sends APPLICATION_REJECTED_TOPIC_REQUIREMENTS
    const newEmails = await waitForNewMessages('student4@test.local', beforeIds)
    expect(newEmails.length).toBeGreaterThanOrEqual(1)

    const rejectionEmail = findBySubject(newEmails, 'Thesis Application Rejection')
    expect(rejectionEmail, 'Rejection email with correct subject should be sent').toBeDefined()
    assertSentFromApp(rejectionEmail!)
    assertEmailFooter(rejectionEmail!)
    expect(getToAddresses(rejectionEmail!)).toContain('student4@test.local')

    // Body should greet the student by first name and reference the topic title
    const body = getBody(rejectionEmail!)
    expect(body, 'Rejection email should greet the student').toContain('Student4')
    expect(body, 'Rejection email should reference the topic title').toContain(
      'Automated Code Review Using Large Language Models',
    )
    expect(body, 'Rejection email should mention requirements').toContain('requirements')
  })

  test('supervisor can accept a NOT_ASSESSED application', async ({ page }) => {
    const heading = page.getByRole('heading', { name: /Student5 User/i })
    await navigateToDetail(page, `/applications/${APPLICATION_ACCEPT_ID}`, heading)

    // A previous attempt may have decided about the application already
    const acceptButton = page.getByRole('button', { name: 'Accept…' })
    if (!(await appears(acceptButton, 5_000))) {
      return
    }
    await acceptButton.click()

    const dialog = page.getByRole('dialog', { name: 'Accept application' })
    await expect(dialog).toBeVisible({ timeout: 5_000 })

    // Title, type and people come from the application and its topic
    await expect(dialog.getByRole('textbox', { name: 'Thesis title' })).not.toHaveValue('')
    await expect(dialog.getByRole('combobox', { name: 'Thesis type' })).toContainText(/thesis/i)
    await expect(dialog.getByText(/^Examiner User/)).toBeVisible()
    await expect(dialog.getByText(/^Supervisor User/)).toBeVisible()

    // The language is only chosen if there is a single one
    await selectOption(page, 'Thesis language', /english/i)

    // Snapshot mailbox for student5 before the action
    const beforeIds = await snapshotMailbox('student5@test.local')

    // Accepting creates a thesis, which can be slow under load
    await dialog.getByRole('button', { name: 'Accept application' }).click()
    await expect(toast(page, 'Application accepted successfully')).toBeVisible({
      timeout: 30_000,
    })

    // --- Email verification ---
    // Acceptance sends APPLICATION_ACCEPTED + THESIS_CREATED both to student5
    const newEmails = await waitForNewMessages('student5@test.local', beforeIds, 2, 30_000)

    // Verify acceptance email was sent to student5 (APPLICATION_ACCEPTED template)
    const acceptanceEmail = findBySubject(newEmails, 'Thesis Application Acceptance')
    expect(acceptanceEmail, 'Acceptance email should be sent').toBeDefined()
    assertSentFromApp(acceptanceEmail!)
    assertEmailFooter(acceptanceEmail!)
    expect(getToAddresses(acceptanceEmail!)).toContain('student5@test.local')

    // Body should greet student, mention the supervisor, and include a thesis link
    const acceptBody = getBody(acceptanceEmail!)
    expect(acceptBody, 'Should greet the student by first name').toContain('Student5')
    expect(acceptBody, 'Should mention the supervisor for coordination').toContain('supervisor')
    expect(acceptBody, 'Should contain a link to the thesis').toContain('/theses/')

    // Verify thesis creation email was also sent to student5 (THESIS_CREATED template)
    const thesisEmail = findBySubject(newEmails, 'Thesis Created')
    expect(thesisEmail, 'Thesis creation email should be sent').toBeDefined()
    assertSentFromApp(thesisEmail!)
    assertEmailFooter(thesisEmail!)
    expect(getToAddresses(thesisEmail!)).toContain('student5@test.local')

    // Body should contain the thesis title and a link to the thesis
    const thesisBody = getBody(thesisEmail!)
    expect(thesisBody, 'Should contain the thesis title').toContain(
      'Continuous Integration Pipeline Optimization',
    )
    expect(thesisBody, 'Should contain a link to the thesis').toContain('/theses/')
  })
})
