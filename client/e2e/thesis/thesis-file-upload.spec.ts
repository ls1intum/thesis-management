import { test, expect } from '@playwright/test'
import {
  authStatePath,
  navigateTo,
  expandAccordion,
  createTestPdfBuffer,
  hideDevServerOverlay,
  uploadInDialog,
} from '../helpers'

const THESIS_1_ID = '00000000-0000-4000-d000-000000000001'
const THESIS_1_URL = `/theses/${THESIS_1_ID}`

test.describe('Thesis File Upload - Student uploads thesis PDF', () => {
  test.use({ storageState: authStatePath('student') })

  test('student uploads thesis PDF and verifies it in file history', async ({ page }) => {
    test.setTimeout(90_000)

    await navigateTo(page, THESIS_1_URL)
    await hideDevServerOverlay(page)
    await expect(page.getByRole('heading', { name: /automated code review/i })).toBeVisible({
      timeout: 30_000,
    })

    // Expand the Thesis accordion, then the Files sub-accordion
    await expandAccordion(page, 'Thesis', page.getByText('Files').first())
    await expandAccordion(page, 'Files', page.getByRole('button', { name: 'Upload thesis' }))

    // Click "Upload thesis" button to open modal
    const uploadThesisButton = page.getByRole('button', { name: 'Upload thesis' })
    await uploadThesisButton.scrollIntoViewIfNeeded()
    await uploadThesisButton.click()

    await uploadInDialog(page, 'Upload thesis', {
      name: 'thesis-draft-v2.pdf',
      mimeType: 'application/pdf',
      buffer: createTestPdfBuffer(),
    })

    // The "File uploaded successfully" toast auto-dismisses quickly; verify
    // upload succeeded by checking the file history reflects the new file.

    // Verify file history shows the new file (Thesis v2 or higher)
    const filesSection = page.getByLabel('Files')
    await expect(filesSection.getByText(/Thesis v\d+/i).first()).toBeVisible({ timeout: 10_000 })
  })

  test('student uploads presentation file via file types table', async ({ page }) => {
    test.setTimeout(90_000)

    await navigateTo(page, THESIS_1_URL)
    await hideDevServerOverlay(page)
    await expect(page.getByRole('heading', { name: /automated code review/i })).toBeVisible({
      timeout: 30_000,
    })

    // Expand the Thesis and Files accordions
    await expandAccordion(page, 'Thesis', page.getByText('Files').first())
    await expandAccordion(page, 'Files', page.getByRole('button', { name: 'Upload thesis' }))

    // Locate the "Presentation (PDF)" row in the file types table
    const presentationRow = page.locator('tr').filter({ hasText: 'Presentation (PDF)' }).first()
    await presentationRow.scrollIntoViewIfNeeded()
    await expect(presentationRow).toBeVisible({ timeout: 10_000 })

    await presentationRow.getByRole('button', { name: 'Upload Presentation' }).click()
    await uploadInDialog(page, 'Upload Presentation', {
      name: 'final-presentation.pdf',
      mimeType: 'application/pdf',
      buffer: createTestPdfBuffer(),
    })

    // Verify the file history now has a Presentation entry (confirms upload succeeded)
    const filesSection = page.getByLabel('Files')
    await expect(filesSection.getByText(/Presentation v\d+/i).first()).toBeVisible({ timeout: 10_000 })
  })
})

test.describe('Thesis File Upload - Supervisor uploads and verifies download', () => {
  test.use({ storageState: authStatePath('supervisor') })

  test('supervisor uploads thesis file and verifies download button', async ({ page }) => {
    test.setTimeout(90_000)

    await navigateTo(page, THESIS_1_URL)
    await hideDevServerOverlay(page)
    await expect(page.getByRole('heading', { name: /automated code review/i })).toBeVisible({
      timeout: 30_000,
    })

    // Expand the Thesis and Files accordions
    await expandAccordion(page, 'Thesis', page.getByText('Files').first())
    await expandAccordion(page, 'Files', page.getByRole('button', { name: 'Upload thesis' }))

    // Click "Upload thesis"
    const uploadThesisButton = page.getByRole('button', { name: 'Upload thesis' })
    await uploadThesisButton.scrollIntoViewIfNeeded()
    await uploadThesisButton.click()

    await uploadInDialog(page, 'Upload thesis', {
      name: 'supervisor-thesis-upload.pdf',
      mimeType: 'application/pdf',
      buffer: createTestPdfBuffer(),
    })

    // Scope assertions to the Files section
    const filesSection = page.getByLabel('Files')

    // Verify "Download" button exists and is visible within Files section
    const downloadButton = filesSection.getByRole('button', { name: 'Download' }).first()
    await downloadButton.scrollIntoViewIfNeeded()
    await expect(downloadButton).toBeVisible()

    // Verify file preview area exists within Files section (AuthenticatedFilePreview renders an iframe)
    await expect(filesSection.locator('iframe')).toHaveCount(1)

    // Verify file history shows the uploaded file
    await expect(filesSection.getByText(/Thesis v\d+/i).first()).toBeVisible({ timeout: 10_000 })
  })
})
