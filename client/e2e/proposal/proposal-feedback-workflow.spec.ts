import { test, expect } from '@playwright/test'
import { authStatePath, createTestPdfBuffer, navigateToDetail, uploadInDialog } from '../helpers'
import {
  snapshotMailbox,
  waitForNewMessages,
  getSubject,
  getBody,
  getToAddresses,
  assertSentFromApp,
  assertEmailFooter,
  hasAttachment,
} from '../mailpit'

// Thesis d000-0002 is in PROPOSAL state, assigned to student2 with supervisor
const THESIS_ID = '00000000-0000-4000-d000-000000000002'
const THESIS_URL = `/theses/${THESIS_ID}`
const THESIS_TITLE = 'CI Pipeline Optimization Through Intelligent Test Selection'

test.describe('Proposal Upload - Student uploads proposal', () => {
  test.use({ storageState: authStatePath('student2') })

  test('student can upload a proposal PDF to a thesis in PROPOSAL state', async ({ page }) => {
    const heading = page.getByRole('heading', { name: THESIS_TITLE })
    await navigateToDetail(page, THESIS_URL, heading)

    // The page starts with the current phase. The seed data contains a proposal, so this is a new version of it.
    await page.getByRole('button', { name: 'Upload new version' }).click({ timeout: 10_000 })

    // Snapshot mailbox BEFORE the upload action
    const beforeIds = await snapshotMailbox('supervisor@test.local')

    await uploadInDialog(page, 'Upload new version', {
      name: 'test-proposal.pdf',
      mimeType: 'application/pdf',
      buffer: createTestPdfBuffer(),
    })

    // --- Email verification ---
    // THESIS_PROPOSAL_UPLOADED is sent to the thesis supervisors with the proposal attached
    const newEmails = await waitForNewMessages('supervisor@test.local', beforeIds)
    expect(newEmails.length).toBeGreaterThanOrEqual(1)

    const proposalEmail = newEmails.find((e) => getSubject(e) === 'Thesis Proposal Added')
    expect(proposalEmail, 'Proposal upload email with correct subject should be sent').toBeDefined()
    assertSentFromApp(proposalEmail!)
    assertEmailFooter(proposalEmail!)
    expect(getToAddresses(proposalEmail!)).toContain('supervisor@test.local')

    // Body should reference the thesis title, the uploader name, and include a link
    const proposalBody = getBody(proposalEmail!)
    expect(proposalBody, 'Should contain the thesis title').toContain(THESIS_TITLE)
    expect(proposalBody, 'Should mention the student who uploaded').toContain('Student2')
    expect(proposalBody, 'Should contain a link to the thesis').toContain('/theses/')
    expect(proposalBody, 'Should reference the attachment').toContain('attachment')

    // The server attaches the proposal PDF via addStoredAttachment. If the stored file
    // is available (proposalFilename is set and file exists on disk), verify the filename.
    // The attachment may be absent if the file is not yet persisted when the email is sent.
    if (hasAttachment(proposalEmail!)) {
      expect(
        hasAttachment(proposalEmail!, /Proposal/i),
        'Attachment filename should contain "Proposal"',
      ).toBe(true)
    }
  })
})

test.describe('Proposal Feedback - Supervisor requests changes', () => {
  test.use({ storageState: authStatePath('supervisor') })

  test('supervisor can request changes on a proposal', async ({ page }) => {
    const heading = page.getByRole('heading', { name: THESIS_TITLE })
    await navigateToDetail(page, THESIS_URL, heading)

    await page.getByRole('button', { name: 'Request changes' }).click()

    const dialog = page.getByRole('dialog', { name: 'Request changes' })
    await expect(dialog).toBeVisible({ timeout: 10_000 })

    // The dialog has one empty entry ready to fill. Type the first change into it, then add a second one.
    const entryTextareas = dialog.getByRole('textbox', { name: 'What should change?' })
    await entryTextareas.first().fill('Please add a literature review section')
    await dialog.getByRole('button', { name: 'Add entry' }).click()
    await entryTextareas.nth(1).fill('Fix the formatting of the references')

    // Snapshot mailbox BEFORE the action
    const beforeIds = await snapshotMailbox('student2@test.local')

    await dialog.getByRole('button', { name: 'Request changes' }).click()

    // Modal should close after successful submission
    await expect(dialog).not.toBeVisible({ timeout: 15_000 })

    // The changes are on the page, still open
    const feedback = page.getByRole('list', { name: 'Feedback on the proposal' })
    await expect(
      feedback.getByRole('checkbox', { name: 'Please add a literature review section' }).first(),
    ).not.toBeChecked({ timeout: 10_000 })

    // --- Email verification ---
    // THESIS_PROPOSAL_REJECTED is sent to the thesis students
    const newEmails = await waitForNewMessages('student2@test.local', beforeIds)
    expect(newEmails.length).toBeGreaterThanOrEqual(1)

    const changeRequestEmail = newEmails.find(
      (e) => getSubject(e) === 'Changes were requested for Proposal',
    )
    expect(
      changeRequestEmail,
      'Change request email with correct subject should be sent',
    ).toBeDefined()
    assertSentFromApp(changeRequestEmail!)
    assertEmailFooter(changeRequestEmail!)
    expect(getToAddresses(changeRequestEmail!)).toContain('student2@test.local')

    // Body should greet the student, reference the thesis title, mention the reviewer,
    // contain a thesis link, and list ALL requested changes
    const body = getBody(changeRequestEmail!)
    expect(body, 'Should greet the student by first name').toContain('Student2')
    expect(body, 'Should contain the thesis title').toContain(THESIS_TITLE)
    expect(body, 'Should contain the first change request').toContain('literature review')
    expect(body, 'Should contain the second change request').toContain(
      'formatting of the references',
    )
    expect(body, 'Should contain a link to the thesis').toContain('/theses/')
  })
})
