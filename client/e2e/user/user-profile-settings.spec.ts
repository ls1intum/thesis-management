import { test, expect } from '@playwright/test'
import { authStatePath, navigateTo, createTestPdfBuffer, chooseFile } from '../helpers'

test.describe('User Profile Settings - Read Only Fields', () => {
  test.use({ storageState: authStatePath('student') })

  test('student can see readonly and editable fields', async ({ page }) => {
    await navigateTo(page, '/settings')

    // Verify "My Information" tab is visible and active
    await expect(page.getByText('My Information')).toBeVisible({ timeout: 15_000 })

    // What comes from the university account is shown, but cannot be edited
    const account = page.getByRole('region', { name: 'University account' })
    await expect(account.getByRole('group', { name: 'Name', exact: true })).toContainText(
      'Student User',
    )
    await expect(account.getByRole('group', { name: 'Email' })).toContainText('student@test.local')
    await expect(account.getByRole('group', { name: 'Matriculation number' })).toBeVisible()
    await expect(account.getByRole('textbox')).toHaveCount(0)

    for (const name of ['Gender', 'Current degree', 'Study program']) {
      await expect(page.getByRole('combobox', { name, exact: true })).toBeVisible()
    }
    await expect(page.getByLabel('Semester in this program')).toBeVisible()

    // Verify the privacy consent checkbox exists
    await expect(page.getByRole('checkbox', { name: /privacy/i })).toBeVisible()

    await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeVisible()

    for (const name of ['Examination report', 'CV']) {
      await expect(page.getByRole('group', { name, exact: true })).toBeVisible()
    }
  })
})

test.describe('User Profile Settings - Update Profile', () => {
  test('student can update profile fields', async ({ browser }) => {
    const context = await browser.newContext({ storageState: authStatePath('student3') })
    const page = await context.newPage()

    try {
      await navigateTo(page, '/settings')

      // Wait for form to load with student3's data
      await expect(page.getByText('My Information')).toBeVisible({ timeout: 15_000 })
      const account = page.getByRole('region', { name: 'University account' })
      await expect(account.getByRole('group', { name: 'Name', exact: true })).toContainText(
        'Student3 User',
      )
      await expect(account.getByRole('group', { name: 'Email' })).toContainText(
        'student3@test.local',
      )

      // Change Gender to Male
      await page.getByRole('combobox', { name: 'Gender', exact: true }).click()
      await page.getByRole('option', { name: 'Male', exact: true }).click()

      // Change Semester
      const semesterInput = page.getByLabel('Semester in this program')
      await semesterInput.click()
      const modifier = process.platform === 'darwin' ? 'Meta' : 'Control'
      await page.keyboard.press(`${modifier}+a`)
      await page.keyboard.type('3')

      // Accept privacy notice
      const privacyCheckbox = page.getByRole('checkbox', { name: /privacy/i })
      if (!(await privacyCheckbox.isChecked())) {
        await privacyCheckbox.check()
      }
      await expect(privacyCheckbox).toBeChecked()

      // Submit form
      const updateButton = page.getByRole('button', { name: 'Save', exact: true })
      await expect(updateButton).toBeEnabled({ timeout: 10_000 })
      await updateButton.click()

      // Verify success notification with exact text from source code
      await expect(page.getByText('Profile saved')).toBeVisible({
        timeout: 10_000,
      })
    } finally {
      await context.close()
    }
  })
})

test.describe('User Profile Settings - Document Upload', () => {
  test('student can upload documents', async ({ browser }) => {
    const context = await browser.newContext({ storageState: authStatePath('student3') })
    const page = await context.newPage()

    try {
      await navigateTo(page, '/settings')
      await expect(page.getByText('My Information')).toBeVisible({ timeout: 15_000 })
      await expect(page.getByRole('region', { name: 'University account' })).toBeVisible({
        timeout: 10_000,
      })

      const pdfBuffer = createTestPdfBuffer()

      for (const [label, name] of [
        ['Examination report', 'test-exam-report.pdf'],
        ['CV', 'test-cv.pdf'],
      ]) {
        await chooseFile(page, label, { name, mimeType: 'application/pdf', buffer: pdfBuffer })
      }

      // Accept privacy notice
      const privacyCheckbox = page.getByRole('checkbox', { name: /privacy/i })
      if (!(await privacyCheckbox.isChecked())) {
        await privacyCheckbox.check()
      }
      await expect(privacyCheckbox).toBeChecked()

      // Submit form
      const updateButton = page.getByRole('button', { name: 'Save', exact: true })
      await expect(updateButton).toBeEnabled({ timeout: 10_000 })
      await updateButton.click()

      // Verify success notification
      await expect(page.getByText('Profile saved')).toBeVisible({
        timeout: 10_000,
      })
    } finally {
      await context.close()
    }
  })
})
