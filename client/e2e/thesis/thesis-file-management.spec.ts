import type { Page } from '@playwright/test'
import { test, expect } from '@playwright/test'
import { authStatePath, navigateToDetail } from '../helpers'

// Thesis 1: WRITING state, the seed data contains a thesis file of the assigned student
const openWritingThesis = async (page: Page) => {
  await navigateToDetail(
    page,
    '/theses/00000000-0000-4000-d000-000000000001',
    page.getByRole('heading', { name: /automated code review/i }),
  )
  return page.getByRole('region', { name: 'Before the final submission' })
}

test.describe('Thesis File Management - WRITING thesis', () => {
  test.use({ storageState: authStatePath('supervisor') })

  test('supervisor can view the files of a WRITING thesis and upload new ones', async ({
    page,
  }) => {
    test.setTimeout(60_000)

    const checklist = await openWritingThesis(page)

    // Every file says whether it is there, with the buttons to open and replace it
    const thesisFile = checklist.getByRole('listitem').filter({ hasText: 'Thesis (PDF)' })
    await expect(thesisFile.getByText(/^Version \d+, uploaded/)).toBeVisible({ timeout: 10_000 })
    await expect(thesisFile.getByRole('button', { name: 'Open Thesis' })).toBeVisible()
    await expect(thesisFile.getByRole('button', { name: 'New version of Thesis' })).toBeVisible()
    await expect(checklist.getByText('Presentation (PDF)', { exact: true })).toBeVisible()
    await expect(checklist.getByText(/\d of \d required files uploaded/)).toBeVisible()

    // Earlier versions are in the history
    await checklist.getByRole('button', { name: 'File history' }).click()
    const history = checklist.getByRole('table', { name: 'File history' })
    await expect(history.getByText('Thesis v1', { exact: true })).toBeVisible()

    await expect(checklist.getByRole('button', { name: 'Mark as final' })).toBeVisible()

    // The document itself is shown below
    const preview = page.getByRole('region', { name: /^Thesis, version \d+$/ })
    await expect(preview.getByRole('button', { name: 'Download' })).toBeVisible()
  })
})

test.describe('Thesis File Management - Student view', () => {
  test.use({ storageState: authStatePath('student') })

  test('student can view and upload the files of their WRITING thesis', async ({ page }) => {
    test.setTimeout(60_000)

    const checklist = await openWritingThesis(page)

    await expect(checklist.getByRole('button', { name: 'New version of Thesis' })).toBeVisible({
      timeout: 10_000,
    })
    await expect(checklist.getByRole('button', { name: 'File history' })).toBeVisible()
    await expect(checklist.getByRole('button', { name: 'Mark as final' })).toBeVisible()
    await expect(page.getByRole('note').getByText(/not the official submission/i)).toBeVisible()
    await expect(page.getByRole('region', { name: 'Comments', exact: true })).toBeVisible()
  })
})

test.describe('Thesis File Management - Non-WRITING thesis', () => {
  test.use({ storageState: authStatePath('supervisor') })

  test('PROPOSAL thesis does not show the files of the thesis', async ({ page }) => {
    // Thesis 2: PROPOSAL state
    await navigateToDetail(
      page,
      '/theses/00000000-0000-4000-d000-000000000002',
      page.getByRole('heading', { name: /CI Pipeline Optimization/i }),
    )

    await expect(page.getByRole('region', { name: /^Proposal/ })).toBeVisible({ timeout: 10_000 })
    await expect(page.getByRole('region', { name: 'Before the final submission' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Mark as final' })).toHaveCount(0)
  })
})
