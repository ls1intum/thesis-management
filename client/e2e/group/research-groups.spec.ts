import { test, expect } from '@playwright/test'
import { authStatePath, navigateTo, saveChanges } from '../helpers'

test.describe('Research Groups - Admin', () => {
  test.use({ storageState: authStatePath('admin') })

  test('research groups page shows groups and search', async ({ page }) => {
    await navigateTo(page, '/research-groups')

    await expect(page.getByRole('heading', { name: /research groups/i })).toBeVisible({
      timeout: 15_000,
    })
    // Search input should be present
    await expect(page.getByPlaceholder(/search research groups/i)).toBeVisible()
    // Create button should be visible
    await expect(page.getByRole('button', { name: /create research group/i })).toBeVisible()
    // Both seeded research groups should appear
    await expect(page.getByText('Applied Software Engineering').first()).toBeVisible()
    await expect(page.getByText('Data Science and Analytics').first()).toBeVisible()

    // Should show group abbreviations
    await expect(page.getByText(/^ASE · /)).toBeVisible()
    await expect(page.getByText(/^DSA · /)).toBeVisible()
  })

  test('search filters research groups', async ({ page }) => {
    await navigateTo(page, '/research-groups')

    await expect(page.getByRole('heading', { name: /research groups/i })).toBeVisible({
      timeout: 15_000,
    })
    // Search for ASE
    await page.getByPlaceholder(/search research groups/i).fill('Applied Software')
    // ASE should still be visible
    await expect(page.getByText('Applied Software Engineering').first()).toBeVisible()
    // DSA should be filtered out
    await expect(page.getByText('Data Science and Analytics')).toBeHidden({ timeout: 3_000 })
  })

  test('research group settings page shows tabs and group info', async ({ page }) => {
    await navigateTo(page, '/research-groups/00000000-0000-4000-a000-000000000001')

    // Should show Research Group Settings heading
    await expect(page.getByRole('heading', { name: /research group settings/i })).toBeVisible({
      timeout: 15_000,
    })

    // General tab should be visible (and selected by default)
    await expect(page.getByRole('tab', { name: 'General' })).toBeVisible()
    // Members tab should exist
    await expect(page.getByRole('tab', { name: 'Members' })).toBeVisible()
    // Email settings tab should also exist
    await expect(page.getByRole('tab', { name: 'Email settings' })).toBeVisible()

    // Group name should be in the Name input field
    await expect(page.getByRole('textbox', { name: 'Name', exact: true })).toHaveValue(
      'Applied Software Engineering',
    )
  })
})

test.describe('Research Group Settings - Examiner', () => {
  test.use({ storageState: authStatePath('examiner') })

  test('examiner who does not manage the group cannot open its settings', async ({ page }) => {
    // UUID matches the ASE research group seeded in seed_dev_test_data.sql
    await navigateTo(page, '/research-groups/00000000-0000-4000-a000-000000000001')

    await expect(
      page.getByRole('heading', { name: 'You do not have access to this page' }),
    ).toBeVisible({ timeout: 15_000 })
  })
})

test.describe('Research Group Settings - Email settings tab', () => {
  test.use({ storageState: authStatePath('admin') })

  const emailSettingsUrl =
    '/research-groups/00000000-0000-4000-a000-000000000001?setting=email-templates'

  test('contains the email settings and the templates', async ({ page }) => {
    await navigateTo(page, emailSettingsUrl)

    const settings = page.getByRole('region', { name: 'Email settings', exact: true })
    await expect(settings).toBeVisible({ timeout: 30_000 })
    await expect(
      settings.getByRole('textbox', { name: 'Additional address for new applications' }),
    ).toBeVisible()
    await expect(settings.getByRole('textbox', { name: 'Email signature' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Email templates' })).toBeVisible()

    // The setting says what both states mean
    const content = page.getByRole('region', { name: 'Application email content' })
    await expect(content.getByText(/with the CV and the reports attached/)).toBeVisible()
    await expect(content.getByText(/short email with the name, the thesis topic/)).toBeVisible()

    // They are only on this tab
    await page.getByRole('tab', { name: 'General' }).click()
    await expect(settings).toBeHidden()
    await expect(content).toBeHidden()
  })

  test('the template for new applications is only used with personal details', async ({ page }) => {
    test.setTimeout(60_000)

    await navigateTo(page, emailSettingsUrl)

    const template = page.getByRole('listitem').filter({
      has: page.getByRole('heading', { name: 'New Thesis Application', exact: true }),
    })
    const disabled = template.getByText('Disabled', { exact: true })
    const toggle = page.getByRole('switch', { name: 'Include personal details and attachments' })
    await expect(template).toBeVisible({ timeout: 30_000 })

    // Off by default
    await expect(disabled).toBeVisible()
    await expect(template.getByRole('button', { name: 'Preview' })).toBeDisabled()
    await expect(template.getByRole('button', { name: 'Edit' })).toBeDisabled()

    await toggle.click()
    await saveChanges(page)
    await expect(disabled).toBeHidden()
    await expect(template.getByRole('button', { name: 'Preview' })).toBeEnabled()

    // Toggle it back off for a clean state
    await toggle.click()
    await saveChanges(page)
    await expect(disabled).toBeVisible()
  })
})

test.describe('Research Groups - Student cannot access admin page', () => {
  test('student is denied access to research groups admin', async ({ page }) => {
    await navigateTo(page, '/research-groups')

    await expect(
      page.getByRole('heading', { name: 'You do not have access to this page' }),
    ).toBeVisible({ timeout: 15_000 })
  })
})

test.describe('Research Groups - DSA group settings', () => {
  test.use({ storageState: authStatePath('admin') })

  test('DSA research group settings are accessible', async ({ page }) => {
    await navigateTo(page, '/research-groups/00000000-0000-4000-a000-000000000002')

    // Should show Research Group Settings heading
    await expect(page.getByRole('heading', { name: /research group settings/i })).toBeVisible({
      timeout: 15_000,
    })

    // DSA group name should be in the Name input field
    await expect(page.getByRole('textbox', { name: 'Name', exact: true })).toHaveValue(
      'Data Science and Analytics',
    )

    // Should have General, Members, and Email settings tabs
    await expect(page.getByRole('tab', { name: 'General' })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Members' })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Email settings' })).toBeVisible()
  })
})
