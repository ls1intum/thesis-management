import { test, expect } from '@playwright/test'
import { authStatePath, navigateTo } from '../helpers'

test.describe('Settings - Student', () => {
  test('settings page shows My information and Notification settings tabs', async ({ page }) => {
    await navigateTo(page, '/settings')

    await expect(page).toHaveURL(/\/settings/)
    // Tab navigation should be visible
    await expect(page.getByRole('tab', { name: 'My information' })).toBeVisible({ timeout: 15_000 })
    await expect(page.getByRole('tab', { name: 'Notification settings' })).toBeVisible()

    // My information tab should show user profile fields from seed data
    const account = page.getByRole('region', { name: 'University account' })
    await expect(account.getByRole('group', { name: 'Name', exact: true })).toContainText(
      'Student User',
    )
    await expect(account.getByRole('group', { name: 'Email' })).toContainText('student@test.local')

    // Student should see matriculation number field
    await expect(account.getByRole('group', { name: 'Matriculation number' })).toBeVisible()
  })

  test('notifications tab shows notification preferences', async ({ page }) => {
    await navigateTo(page, '/settings/notifications')

    await expect(page).toHaveURL(/\/settings\/notifications/)
    await expect(page.getByRole('tab', { name: 'Notification settings' })).toBeVisible({
      timeout: 15_000,
    })

    // Should show notification preference options (toggles, auto-saved)
    await expect(page.getByRole('switch', { name: 'Presentation invitations' })).toBeVisible()

    // Student should also see Thesis comments toggle
    await expect(page.getByRole('switch', { name: 'Thesis comments' })).toBeVisible()
  })
})

test.describe('Settings - Supervisor', () => {
  test.use({ storageState: authStatePath('supervisor') })

  test('settings page shows supervisor profile data', async ({ page }) => {
    await navigateTo(page, '/settings')

    await expect(page.getByRole('tab', { name: 'My information' })).toBeVisible({ timeout: 15_000 })
    await expect(page.getByRole('tab', { name: 'Notification settings' })).toBeVisible()

    // Verify supervisor-specific profile data from seed
    const account = page.getByRole('region', { name: 'University account' })
    await expect(account.getByRole('group', { name: 'Name', exact: true })).toContainText(
      'Supervisor User',
    )
    await expect(account.getByRole('group', { name: 'Email' })).toContainText(
      'supervisor@test.local',
    )
  })
})

test.describe('Settings - Examiner', () => {
  test.use({ storageState: authStatePath('examiner') })

  test('settings page shows examiner profile data', async ({ page }) => {
    await navigateTo(page, '/settings')

    await expect(page.getByRole('tab', { name: 'My information' })).toBeVisible({ timeout: 15_000 })
    await expect(page.getByRole('tab', { name: 'Notification settings' })).toBeVisible()

    // Verify examiner-specific profile data from seed
    const account = page.getByRole('region', { name: 'University account' })
    await expect(account.getByRole('group', { name: 'Name', exact: true })).toContainText(
      'Examiner User',
    )
    await expect(account.getByRole('group', { name: 'Email' })).toContainText('examiner@test.local')
  })

  test('examiner notification settings show expected preferences', async ({ page }) => {
    await navigateTo(page, '/settings/notifications')

    await expect(page.getByRole('tab', { name: 'Notification settings' })).toBeVisible({
      timeout: 15_000,
    })

    // Examiner has notification settings configured in seed data
    await expect(page.getByRole('switch', { name: 'Presentation invitations' })).toBeVisible()

    // Examiner should see additional notification types (new-applications, thesis-comments, review reminder)
    await expect(page.getByRole('combobox', { name: 'New applications' })).toBeVisible()
    await expect(page.getByRole('switch', { name: 'Application review reminder' })).toBeVisible()
    await expect(page.getByRole('switch', { name: 'Thesis comments' })).toBeVisible()
  })
})
