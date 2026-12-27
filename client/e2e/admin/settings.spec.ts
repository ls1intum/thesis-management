import { test, expect } from '@playwright/test'
import { authStatePath, navigateTo } from '../helpers'

test.describe('Settings - Student', () => {
  test('settings page shows My Information and Notification Settings tabs', async ({ page }) => {
    await navigateTo(page, '/settings')

    await expect(page).toHaveURL(/\/settings/)
    // Tab navigation should be visible
    await expect(page.getByText('My Information')).toBeVisible({ timeout: 15_000 })
    await expect(page.getByText('Notification Settings')).toBeVisible()

    // My Information tab should show user profile fields from seed data
    const account = page.getByRole('region', { name: 'University account' })
    await expect(account.getByRole('group', { name: 'Name', exact: true })).toContainText(
      'Student User',
    )
    await expect(account.getByRole('group', { name: 'Email' })).toContainText(
      'student@test.local',
    )

    // Student should see matriculation number field
    await expect(account.getByRole('group', { name: 'Matriculation number' })).toBeVisible()
  })

  test('notifications tab shows notification preferences', async ({ page }) => {
    await navigateTo(page, '/settings/notifications')

    await expect(page).toHaveURL(/\/settings\/notifications/)
    await expect(page.getByText('Notification Settings')).toBeVisible({ timeout: 15_000 })

    // Should show notification preference options (toggles, auto-saved)
    await expect(page.getByText('Presentation Invitations')).toBeVisible()

    // Student should also see Thesis Comments toggle
    await expect(page.getByText('Thesis Comments')).toBeVisible()
  })
})

test.describe('Settings - Supervisor', () => {
  test.use({ storageState: authStatePath('supervisor') })

  test('settings page shows supervisor profile data', async ({ page }) => {
    await navigateTo(page, '/settings')

    await expect(page.getByText('My Information')).toBeVisible({ timeout: 15_000 })
    await expect(page.getByText('Notification Settings')).toBeVisible()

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

    await expect(page.getByText('My Information')).toBeVisible({ timeout: 15_000 })
    await expect(page.getByText('Notification Settings')).toBeVisible()

    // Verify examiner-specific profile data from seed
    const account = page.getByRole('region', { name: 'University account' })
    await expect(account.getByRole('group', { name: 'Name', exact: true })).toContainText(
      'Examiner User',
    )
    await expect(account.getByRole('group', { name: 'Email' })).toContainText(
      'examiner@test.local',
    )
  })

  test('examiner notification settings show expected preferences', async ({ page }) => {
    await navigateTo(page, '/settings/notifications')

    await expect(page.getByText('Notification Settings')).toBeVisible({ timeout: 15_000 })

    // Examiner has notification settings configured in seed data
    await expect(page.getByText('Presentation Invitations')).toBeVisible()

    // Examiner should see additional notification types (new-applications, thesis-comments, review reminder)
    await expect(page.getByText('New Applications')).toBeVisible()
    await expect(page.getByText('Application Review Reminder')).toBeVisible()
    await expect(page.getByText('Thesis Comments')).toBeVisible()
  })
})
