import { test, expect, type Page } from '@playwright/test'
import { authStatePath, navigateTo, toast } from '../helpers'

test.describe('Email template editing', () => {
  test.use({ storageState: authStatePath('admin') })

  const researchGroupUrl = '/research-groups/00000000-0000-4000-a000-000000000001'
  const templateSearchText = 'same supervisor and examiner'
  const templateDescription = 'Application was accepted with same supervisor and examiner'

  const openEmailTemplates = async (page: Page) => {
    await navigateTo(page, researchGroupUrl)
    await expect(page.getByRole('heading', { name: /research group settings/i })).toBeVisible({
      timeout: 15_000,
    })
    await page.getByRole('tab', { name: 'Email Settings' }).click()
    await expect(page.getByRole('heading', { name: 'Email templates' })).toBeVisible()
  }

  // Filters the list to a unique acceptance template that is in use
  const findAcceptanceTemplate = async (page: Page) => {
    await page.getByRole('searchbox', { name: 'Search email templates' }).fill(templateSearchText)
    const template = page
      .getByRole('listitem')
      .filter({ has: page.getByText(templateDescription, { exact: true }) })
    await expect(template).toBeVisible({ timeout: 10_000 })
    return template
  }

  const openEditor = async (page: Page) => {
    const template = await findAcceptanceTemplate(page)
    await template.getByRole('link', { name: 'Edit' }).click()
    await expect(page.getByRole('heading', { name: 'Edit email template' })).toBeVisible({
      timeout: 15_000,
    })
  }

  test('admin can preview a template and open the editor', async ({ page }) => {
    test.setTimeout(60_000)

    await openEmailTemplates(page)

    // The preview shows the email with example data instead of the expressions
    const template = await findAcceptanceTemplate(page)
    await template.getByRole('button', { name: 'Preview' }).click()
    const preview = page.getByRole('dialog')
    await expect(preview.getByText(templateDescription, { exact: true })).toBeVisible()
    await expect(preview.getByRole('link', { name: 'Edit template' })).toBeVisible()
    await expect(preview.getByText('Loading preview')).toBeHidden()
    await expect(preview.getByText('applicantFirstName')).toHaveCount(0)
    await preview.getByRole('button', { name: 'Close' }).last().click()
    await expect(preview).toBeHidden()

    await openEditor(page)

    const subject = page.getByRole('textbox', { name: 'Subject' })
    await expect(subject).toBeVisible()
    await expect(subject).not.toHaveValue('')

    // The text with its formats and variables
    await expect(page.getByRole('textbox', { name: 'Text', exact: true })).toBeVisible()
    await expect(page.getByRole('toolbar', { name: 'Formatting' })).toBeVisible()
    await page.getByRole('combobox', { name: 'Add variable' }).click()
    await expect(page.getByRole('option').first()).toBeVisible()
    await page.keyboard.press('Escape')

    await expect(page.getByRole('button', { name: 'Save changes' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Reset to default' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Discard changes' })).toBeVisible()
  })

  test('admin can edit a template and go back to the default', async ({ page }) => {
    test.setTimeout(60_000)

    await openEmailTemplates(page)
    await openEditor(page)

    const subject = page.getByRole('textbox', { name: 'Subject' })
    const resetButton = page.getByRole('button', { name: 'Reset to default' })
    const saveButton = page.getByRole('button', { name: 'Save changes' })

    // A previous run may have stopped before it cleaned up
    if (await resetButton.isEnabled()) {
      await resetButton.click()
    }
    const defaultSubject = await subject.inputValue()

    await subject.fill('E2E Test - Modified Subject')
    await saveButton.click()
    await expect(toast(page, 'Email template saved')).toBeVisible({ timeout: 10_000 })
    await expect(subject).toHaveValue('E2E Test - Modified Subject')

    // Saving the default template deletes the version of the research group
    await expect(resetButton).toBeEnabled({ timeout: 5_000 })
    await resetButton.click()
    await expect(subject).toHaveValue(defaultSubject)
    await saveButton.click()
    await expect(toast(page, /Custom template deleted/)).toBeVisible({ timeout: 10_000 })
    await expect(resetButton).toBeDisabled()
  })
})
