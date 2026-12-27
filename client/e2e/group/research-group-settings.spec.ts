import { test, expect } from '@playwright/test'
import { authStatePath, navigateTo } from '../helpers'

const ASE_SETTINGS_URL = '/research-groups/00000000-0000-4000-a000-000000000001'

test.describe('Research Group Settings - Admin', () => {
  test.use({ storageState: authStatePath('admin') })

  test('admin can view and configure research group settings', async ({ page }) => {
    test.setTimeout(60_000)

    await navigateTo(page, ASE_SETTINGS_URL)

    await expect(page.getByRole('heading', { name: 'Research group settings' })).toBeVisible({
      timeout: 30_000,
    })
    await expect(page.getByRole('tab', { name: 'General' })).toHaveAttribute(
      'aria-selected',
      'true',
    )

    // The data of the seeded group
    const information = page.getByRole('region', { name: 'Group information' })
    await expect(information.getByRole('textbox', { name: 'Name' })).toHaveValue(
      'Applied Software Engineering',
    )
    await expect(information.getByRole('textbox', { name: 'Abbreviation' })).toHaveValue('ASE')

    for (const title of [
      'Scientific writing guide',
      'Automatic rejection',
      'Application limit',
      'Proposal phase',
      'Presentations',
      'Grading scheme',
    ]) {
      await expect(page.getByRole('region', { name: title, exact: true })).toBeVisible()
    }
  })

  test('the open tab is part of the address', async ({ page }) => {
    await navigateTo(page, ASE_SETTINGS_URL)

    await page.getByRole('tab', { name: 'Members' }).click({ timeout: 30_000 })
    await expect(page).toHaveURL(/setting=members/)
    await expect(page.getByRole('row', { name: /Examiner User/ })).toBeVisible({ timeout: 10_000 })
    await expect(page.getByRole('row', { name: /Supervisor User/ }).first()).toBeVisible()

    await page.reload()
    await expect(page.getByRole('tab', { name: 'Members' })).toHaveAttribute(
      'aria-selected',
      'true',
      { timeout: 30_000 },
    )

    await page.getByRole('tab', { name: 'Email settings' }).click()
    await expect(page).toHaveURL(/setting=email-templates/)
    await expect(page.getByRole('region', { name: 'Application email content' })).toBeVisible()

    await page.getByRole('tab', { name: 'General' }).click()
    await expect(page).not.toHaveURL(/setting=/)
  })
})
