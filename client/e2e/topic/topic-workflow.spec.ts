import { test, expect } from '@playwright/test'
import {
  authStatePath,
  choosePerson,
  fillRichTextEditor,
  navigateTo,
  selectOption,
  toast,
} from '../helpers'

test.describe('Topic Workflow - Examiner creates a topic', () => {
  test.use({ storageState: authStatePath('examiner') })

  test('examiner can create a new topic via the manage topics page', async ({ page }) => {
    test.setTimeout(120_000) // Extended timeout — form with server-side search fields

    await navigateTo(page, '/topics')
    await expect(page.getByRole('heading', { name: 'Manage topics', exact: true })).toBeVisible({
      timeout: 30_000,
    })

    await page.getByRole('button', { name: 'Create topic' }).click()

    const dialog = page.getByRole('dialog', { name: 'Create topic' })
    await expect(dialog).toBeVisible({ timeout: 5_000 })

    await dialog
      .getByRole('textbox', { name: 'Title' })
      .fill('E2E Test Topic: Automated Testing Strategies')

    // The list stays open for further choices
    await selectOption(page, 'Thesis types', /master/i)
    await dialog.getByRole('combobox', { name: 'Thesis types' }).press('Escape')
    await expect(page.getByRole('option')).toHaveCount(0)

    await choosePerson(dialog, 'Examiner', /examiner/i)
    await choosePerson(dialog, 'Supervisors', /supervisor/i)

    // Only administrators can choose the research group. For everybody else it is their own one.
    await expect(dialog.getByRole('textbox', { name: 'Research group' })).not.toHaveValue('')

    await fillRichTextEditor(
      page,
      'Problem statement',
      'This topic explores automated testing strategies for modern web applications, focusing on E2E testing frameworks and CI integration.',
      dialog,
    )

    await dialog.getByRole('button', { name: 'Create topic' }).click()

    await expect(dialog).toBeHidden({ timeout: 15_000 })
    await expect(toast(page, 'Topic created successfully')).toBeVisible({ timeout: 10_000 })
  })
})

test.describe('Topic Workflow - Examiner2 creates a topic for DSA group', () => {
  test.use({ storageState: authStatePath('examiner2') })

  test('examiner2 can access the create topic form with DSA group pre-filled', async ({ page }) => {
    test.setTimeout(120_000)

    await navigateTo(page, '/topics')
    await expect(page.getByRole('heading', { name: 'Manage topics', exact: true })).toBeVisible({
      timeout: 30_000,
    })

    // Should show seeded DSA topics (Anomaly Detection is Topic 3, DSA group)
    await expect(page.getByText(/Anomaly Detection/i).first()).toBeVisible({ timeout: 10_000 })

    await page.getByRole('button', { name: 'Create topic' }).click()
    const dialog = page.getByRole('dialog', { name: 'Create topic' })
    await expect(dialog).toBeVisible({ timeout: 5_000 })
    await expect(dialog.getByRole('textbox', { name: 'Title' })).toBeVisible()

    // Only administrators can choose the research group. For everybody else it is their own one.
    await expect(dialog.getByRole('textbox', { name: 'Research group' })).not.toHaveValue('')

    // Close without creating
    await dialog.getByRole('button', { name: 'Close' }).click()
    await expect(dialog).toBeHidden({ timeout: 3_000 })
  })
})
