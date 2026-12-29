import { test, expect } from '@playwright/test'
import {
  authStatePath,
  fillRichTextEditor,
  navigateTo,
  navigateToThesisConfig,
  saveChanges,
} from '../helpers'

const THESIS_ID = '00000000-0000-4000-d000-000000000016'
const THESIS_URL = `/theses/${THESIS_ID}`
const THESIS_TITLE = 'E2E Gap2: Content Editing Test Thesis'

test.describe('Thesis Content Editing - Supervisor', () => {
  test.use({ storageState: authStatePath('supervisor') })

  test('supervisor can edit thesis configuration', async ({ page }) => {
    test.setTimeout(90_000)

    // Navigate directly to the standalone Configuration page
    await navigateToThesisConfig(page, THESIS_ID)

    // Verify form fields are visible and have expected initial values
    const titleInput = page.getByRole('textbox', { name: 'Title' })
    await expect(titleInput).toBeVisible()
    await expect(titleInput).toHaveValue(THESIS_TITLE)
    await expect(titleInput).toBeEnabled()

    // Verify Close thesis button is visible for supervisor
    await expect(page.getByRole('button', { name: 'Close thesis' })).toBeVisible()

    const visibilityInput = page.getByRole('combobox', { name: 'Visibility' })
    const currentVisibility = await visibilityInput.inputValue()
    const targetVisibility = currentVisibility === 'Internal' ? 'Private' : 'Internal'

    // Change visibility to a different valid value so retries remain idempotent
    await visibilityInput.click()
    await page.getByRole('option', { name: new RegExp(`^${targetVisibility}`) }).click()

    // Wait for the select value to update before submitting
    await expect(visibilityInput).toHaveValue(targetVisibility, { timeout: 5_000 })

    // Another number than before, for the same reason
    const creditsInput = page.getByRole('textbox', { name: 'Credits for the thesis' })
    const targetCredits = (await creditsInput.inputValue()) === '30' ? '15' : '30'
    await creditsInput.fill(targetCredits)

    await saveChanges(page)

    // Verify success notification with exact text from source code
    await expect(page.getByText('Thesis updated successfully')).toBeVisible({ timeout: 10_000 })

    // Revisit the configuration page and verify the updated fields persisted
    await navigateToThesisConfig(page, THESIS_ID)
    await expect(page.getByRole('textbox', { name: 'Title' })).toHaveValue(THESIS_TITLE)
    await expect(page.getByRole('combobox', { name: 'Visibility' })).toHaveValue(targetVisibility)
    await expect(page.getByRole('textbox', { name: 'Credits for the thesis' })).toHaveValue(
      targetCredits,
    )
  })
})

test.describe('Thesis Content Editing - Student', () => {
  test('student can edit thesis info', async ({ browser }) => {
    const context = await browser.newContext({ storageState: authStatePath('student4') })
    const page = await context.newPage()

    try {
      test.setTimeout(90_000)

      await navigateTo(page, THESIS_URL)
      await expect(page.getByRole('heading', { name: /E2E Gap2/i })).toBeVisible({
        timeout: 15_000,
      })

      const details = page.getByRole('region', { name: 'Details' })
      await details.getByRole('button', { name: 'Edit details' }).click()

      const dialog = page.getByRole('dialog', { name: 'Edit details' })
      await expect(dialog.getByRole('textbox', { name: 'English title' })).toHaveValue(THESIS_TITLE)
      await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeVisible()

      await fillRichTextEditor(
        page,
        'Abstract',
        'E2E test abstract: exploring content editing workflows',
        dialog,
      )

      await dialog.getByRole('button', { name: 'Save details' }).click()

      await expect(page.getByText('Details updated successfully')).toBeVisible({
        timeout: 10_000,
      })
      await expect(dialog).toBeHidden()

      // The new abstract is shown on the page
      await expect(details.getByText('exploring content editing workflows')).toBeVisible()
    } finally {
      await context.close()
    }
  })

  test('student is redirected away from the configuration page', async ({ browser }) => {
    const context = await browser.newContext({ storageState: authStatePath('student4') })
    const page = await context.newPage()

    try {
      test.setTimeout(90_000)

      // Students accessing /theses/:id/configuration should be redirected to /theses/:id
      await navigateTo(page, `${THESIS_URL}/configuration`)
      await expect(page).toHaveURL(new RegExp(`${THESIS_ID}$`), { timeout: 15_000 })
      await expect(page.getByRole('heading', { name: /E2E Gap2/i })).toBeVisible({
        timeout: 15_000,
      })

      // Students do not find a link to the configuration either
      await expect(page.getByRole('button', { name: 'More actions for this thesis' })).toBeVisible()
      await expect(page.getByRole('link', { name: 'Configuration' })).toHaveCount(0)
    } finally {
      await context.close()
    }
  })
})
