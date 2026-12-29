import type { Page } from '@playwright/test'
import { test, expect } from '@playwright/test'
import {
  authStatePath,
  createTestPdfBuffer,
  hideDevServerOverlay,
  navigateToDetail,
  uploadInDialog,
} from '../helpers'

const THESIS_1_ID = '00000000-0000-4000-d000-000000000001'
const THESIS_1_URL = `/theses/${THESIS_1_ID}`

const openChecklist = async (page: Page) => {
  await navigateToDetail(
    page,
    THESIS_1_URL,
    page.getByRole('heading', { name: /automated code review/i }),
  )
  await hideDevServerOverlay(page)
  return page.getByRole('region', { name: 'Before the final submission' })
}

const pdf = (name: string) => ({
  name,
  mimeType: 'application/pdf',
  buffer: createTestPdfBuffer(),
})

test.describe('Thesis File Upload - Student uploads thesis PDF', () => {
  test.use({ storageState: authStatePath('student') })

  test('student uploads thesis PDF and verifies it in file history', async ({ page }) => {
    test.setTimeout(90_000)

    const checklist = await openChecklist(page)

    // The seed data contains a thesis file, so this is a new version of it
    await checklist.getByRole('button', { name: 'New version of Thesis' }).click()
    await uploadInDialog(page, 'New version of Thesis', pdf('thesis-draft-v2.pdf'))

    // The "File uploaded successfully" toast disappears quickly. The file history proves the upload as well.
    await checklist.getByRole('button', { name: 'File history' }).click()
    const history = checklist.getByRole('table', { name: 'File history' })
    await expect(history.getByText('Thesis v2', { exact: true })).toBeVisible({ timeout: 10_000 })
  })

  test('student uploads the presentation that is still missing', async ({ page }) => {
    test.setTimeout(90_000)

    const checklist = await openChecklist(page)

    const presentation = checklist.getByRole('listitem').filter({ hasText: 'Presentation (PDF)' })
    // Another run against the same data may have uploaded one before
    await presentation
      .getByRole('button', { name: /^(Upload|New version of) Presentation$/ })
      .click()
    await uploadInDialog(page, 'Presentation', pdf('final-presentation.pdf'))

    // The file is ticked off, and it is in the history
    await expect(presentation.getByText(/^Version \d+, uploaded/)).toBeVisible({ timeout: 10_000 })
    await checklist.getByRole('button', { name: 'File history' }).click()
    const history = checklist.getByRole('table', { name: 'File history' })
    await expect(history.getByText('Presentation v1', { exact: true })).toBeVisible()
  })
})

test.describe('Thesis File Upload - Supervisor uploads and verifies download', () => {
  test.use({ storageState: authStatePath('supervisor') })

  test('supervisor uploads thesis file and verifies download button', async ({ page }) => {
    test.setTimeout(90_000)

    const checklist = await openChecklist(page)

    await checklist.getByRole('button', { name: 'New version of Thesis' }).click()
    await uploadInDialog(page, 'New version of Thesis', pdf('supervisor-thesis-upload.pdf'))

    // The new version is shown right away (AuthenticatedFilePreview renders an iframe) and can be downloaded
    const preview = page.getByRole('region', { name: /^Thesis, version ([2-9]|\d{2,})$/ })
    await expect(preview.locator('iframe')).toHaveCount(1, { timeout: 10_000 })
    await expect(preview.getByRole('button', { name: 'Download' })).toBeVisible()

    await checklist.getByRole('button', { name: 'File history' }).click()
    const history = checklist.getByRole('table', { name: 'File history' })
    await expect(history.getByText('Thesis v2', { exact: true })).toBeVisible()
  })
})
