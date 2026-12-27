import { test, expect } from '../resource-lock'
import { appears, authStatePath, fillRichTextEditor, navigateToDetail } from '../helpers'
import {
  snapshotMailbox,
  waitForNewMessages,
  getSubject,
  getBody,
  getToAddresses,
  assertSentFromApp,
  assertEmailFooter,
} from '../mailpit'

// Thesis d000-0003: ASSESSED state, student3, supervisor2, examiner2 (DSA group)
// Seed data includes an assessment by supervisor2, matching the ASSESSED state.
// examiner2 has both supervisor and examiner access (as examiner on the thesis).
const THESIS_ID = '00000000-0000-4000-d000-000000000003'
const THESIS_URL = `/theses/${THESIS_ID}`
const THESIS_TITLE = 'Online Anomaly Detection in IoT Sensor Streams'

test.describe.serial('Thesis Grading Workflow', () => {
  test('examiner can submit an assessment on an ASSESSED thesis', async ({ browser }) => {
    // A German browser takes a point for a thousands separator, and still both decimal signs have to work
    const context = await browser.newContext({
      storageState: authStatePath('examiner2'),
      locale: 'de-DE',
    })
    const page = await context.newPage()

    const heading = page.getByRole('heading', { name: THESIS_TITLE })
    // The page starts with the current phase, which is the grade already
    await navigateToDetail(page, `${THESIS_URL}?phase=assessment`, heading)

    // Check if the assessment section is actionable (thesis may already be FINISHED from a prior run)
    const editButton = page.getByRole('button', { name: 'Edit assessment' })
    const addButton = page.getByRole('button', { name: 'Add assessment' })
    await appears(editButton.or(addButton).first(), 5_000)
    const hasEdit = await editButton.isVisible()
    const hasAdd = await addButton.isVisible()

    if (!hasEdit && !hasAdd) {
      await expect(page.getByRole('region', { name: 'Assessment' })).toBeVisible()
      await context.close()
      return
    }

    if (hasEdit) {
      await editButton.click()
    } else {
      await addButton.click()
    }

    const dialog = page.getByRole('dialog', { name: /^(Add|Edit) assessment$/ })
    await expect(dialog).toBeVisible({ timeout: 5_000 })

    // Fill in assessment fields
    await fillRichTextEditor(
      page,
      'Summary',
      'The thesis provides a comprehensive analysis of anomaly detection methods for IoT sensor data.',
      dialog,
    )
    await fillRichTextEditor(
      page,
      'Strengths',
      'Strong methodology and well-structured experiments with real-world datasets.',
      dialog,
    )
    await fillRichTextEditor(
      page,
      'Weaknesses',
      'Limited discussion of related work in the streaming domain.',
      dialog,
    )

    // Fill in the grades of the components (the DSA group has a grading scheme)
    const components = dialog.getByRole('group', { name: /^Component \d+$/ })
    await expect(components.first()).toBeVisible({ timeout: 10_000 })
    const grades = ['1.3', '1,7', '2.0']
    const componentCount = Math.min(await components.count(), grades.length)
    for (let i = 0; i < componentCount; i++) {
      await components.nth(i).getByRole('textbox', { name: 'Grade' }).fill(grades[i])
    }
    // 1.3 * 40% + 1.7 * 30% + 2.0 * 30% = 1.63
    await expect(dialog.getByText('Calculated grade: 1.6')).toBeVisible()

    await dialog.getByRole('textbox', { name: 'Grade suggestion' }).fill('1.3')

    // Snapshot mailbox BEFORE submitting
    const beforeIds = await snapshotMailbox('examiner2@test.local')

    // Wait for all form state to propagate before checking submit button
    const submitButton = dialog.getByRole('button', { name: 'Submit assessment' })
    await expect(submitButton).toBeEnabled({ timeout: 10_000 })
    await submitButton.click()

    // Modal should close
    await expect(dialog).not.toBeVisible({ timeout: 15_000 })

    // Verify success notification
    await expect(page.getByText('Assessment submitted successfully')).toBeVisible({
      timeout: 10_000,
    })

    // --- Email verification ---
    // THESIS_ASSESSMENT_ADDED is sent to thesis examiners EXCEPT the sender.
    // MailBuilder excludes the primarySender from recipients when secondaryRecipients
    // is empty (MailBuilder.java line 508). Since examiner2 is both the submitter
    // and the only examiner on this thesis, no email is sent.
    //
    // NOTE: To fully test the THESIS_ASSESSMENT_ADDED email template, a test with
    // a thesis that has multiple examiners would be needed (so the non-submitting
    // examiner receives the email). This is a known coverage gap.
    //
    // We verify that NO assessment email was sent to examiner2 (confirms the
    // sender-exclusion logic works correctly).
    const afterIds = await snapshotMailbox('examiner2@test.local')
    const newIds = [...afterIds].filter((id) => !beforeIds.has(id))
    expect(
      newIds.length,
      'No assessment email should be sent to the examiner who submitted it',
    ).toBe(0)

    await context.close()
  })

  test('examiner can submit a final grade on an ASSESSED thesis', async ({ browser }) => {
    const context = await browser.newContext({ storageState: authStatePath('examiner2') })
    const page = await context.newPage()

    const heading = page.getByRole('heading', { name: THESIS_TITLE })
    await navigateToDetail(page, THESIS_URL, heading)

    // Check if "Add final grade" button is available
    const addGradeButton = page.getByRole('button', { name: 'Add final grade' })
    const editGradeButton = page.getByRole('button', { name: 'Edit final grade' })
    await appears(addGradeButton.or(editGradeButton).first(), 5_000)
    const hasAdd = await addGradeButton.isVisible()
    const hasEdit = await editGradeButton.isVisible()

    if (!hasAdd && !hasEdit) {
      // Thesis already past GRADED in a parallel run — verify the read-only final grade is shown.
      await expect(page.getByRole('region', { name: 'Final grade' })).toBeVisible()
      await context.close()
      return
    }

    const gradeButton = hasAdd ? addGradeButton : editGradeButton
    await gradeButton.click()

    const gradeDialog = page.getByRole('dialog', { name: /^(Add|Edit) final grade$/ })
    await expect(gradeDialog).toBeVisible({ timeout: 5_000 })

    await expect(
      gradeDialog.getByRole('combobox', { name: 'Visibility of the thesis' }),
    ).toBeVisible()
    await gradeDialog.getByRole('textbox', { name: 'Final grade' }).fill('1.3')

    await fillRichTextEditor(page, 'Feedback', 'Excellent work overall.', gradeDialog)

    // Snapshot mailbox BEFORE submitting
    const beforeIds = await snapshotMailbox('student3@test.local')

    const submitButton = gradeDialog.getByRole('button', { name: 'Submit grade' })
    await expect(submitButton).toBeEnabled({ timeout: 5_000 })
    await submitButton.click()

    // Modal should close
    await expect(gradeDialog).not.toBeVisible({ timeout: 15_000 })

    // Verify success notification
    await expect(page.getByText('Final Grade submitted successfully')).toBeVisible({
      timeout: 10_000,
    })

    // The page is updated from the response without a reload: the grade is shown, it can be edited, and the
    // thesis can now be marked as finished (the thesis state is GRADED)
    const finalGradeSection = page.getByRole('region', { name: 'Final grade' })
    await expect(finalGradeSection.getByText('1.3', { exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Edit final grade' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Mark thesis as finished' })).toBeVisible()

    // --- Email verification ---
    // The email is delivered in the background, after the response above.
    // THESIS_FINAL_GRADE is sent to the thesis students (student3)
    const newEmails = await waitForNewMessages('student3@test.local', beforeIds)
    expect(newEmails.length).toBeGreaterThanOrEqual(1)

    const gradeEmail = newEmails.find((e) => getSubject(e) === 'Final Grade available for Thesis')
    expect(gradeEmail, 'Final grade email should be sent').toBeDefined()
    assertSentFromApp(gradeEmail!)
    assertEmailFooter(gradeEmail!)
    expect(getToAddresses(gradeEmail!)).toContain('student3@test.local')

    // Body should contain: greeting, thesis title, examiner name, final grade,
    // feedback text, and a link to the thesis
    const body = getBody(gradeEmail!)
    expect(body, 'Should greet the student by first name').toContain('Student3')
    expect(body, 'Should contain the thesis title').toContain(THESIS_TITLE)
    expect(body, 'Should contain the final grade value').toContain('1.3')
    expect(body, 'Should contain the feedback text').toContain('Excellent work overall')
    expect(body, 'Should contain a link to the thesis').toContain('/theses/')
    expect(body, 'Should mention the examiner name').toContain('Examiner2')

    await context.close()
  })

  test('examiner can mark a GRADED thesis as finished', async ({ browser }) => {
    const context = await browser.newContext({ storageState: authStatePath('examiner2') })
    const page = await context.newPage()

    const heading = page.getByRole('heading', { name: THESIS_TITLE })
    await navigateToDetail(page, THESIS_URL, heading)

    const finishButton = page.getByRole('button', { name: 'Mark thesis as finished' })
    const isGraded = await appears(finishButton, 5_000)

    if (!isGraded) {
      // Already FINISHED in a parallel run — verify the final grade is rendered read-only.
      await expect(page.getByRole('region', { name: 'Final grade' })).toBeVisible()
      await context.close()
      return
    }

    await finishButton.click()

    await expect(page.getByText('Thesis successfully marked as finished')).toBeVisible({
      timeout: 10_000,
    })

    await context.close()
  })
})
