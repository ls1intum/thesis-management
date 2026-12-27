import { test, expect } from '@playwright/test'
import { authStatePath, navigateTo } from '../helpers'

test.describe('Presentations - Student', () => {
  test('presentations page shows heading and calendar subscription', async ({ page }) => {
    await navigateTo(page, '/presentations')

    await expect(page.getByRole('heading', { name: 'Presentations', exact: true })).toBeVisible({
      timeout: 15_000,
    })

    // The address of the calendar can be copied
    await expect(page.getByRole('group', { name: 'Calendar address' })).toContainText(
      '/api/v2/calendar/presentations/',
      { timeout: 15_000 },
    )

    // No request of the page may have reported an error
    await page.waitForLoadState('networkidle')
    await expect(page.getByRole('alert')).toHaveCount(0)
  })
})

test.describe('Presentations - Examiner', () => {
  test.use({ storageState: authStatePath('examiner') })

  test('presentations page shows calendar subscription for examiner', async ({ page }) => {
    await navigateTo(page, '/presentations')

    await expect(page.getByRole('heading', { name: 'Presentations', exact: true })).toBeVisible({
      timeout: 15_000,
    })

    // The address of the calendar can be copied
    await expect(page.getByRole('group', { name: 'Calendar address' })).toContainText(
      '/api/v2/calendar/presentations/',
      { timeout: 15_000 },
    )

    // No request of the page may have reported an error
    await page.waitForLoadState('networkidle')
    await expect(page.getByRole('alert')).toHaveCount(0)
  })
})

test.describe('Presentations - Public', () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test('public presentation detail page shows thesis and presentation info', async ({ page }) => {
    // Seeded public FINAL presentation for thesis 3 (anomaly detection)
    await navigateTo(page, '/presentations/00000000-0000-4000-e300-000000000002')

    // Should show thesis title in heading
    await expect(page.getByRole('heading', { name: /anomaly detection/i })).toBeVisible({
      timeout: 15_000,
    })
    // Should show presentation type (Final)
    await expect(page.getByRole('group', { name: 'Type', exact: true })).toContainText('Final')
    // Should show location from seed data
    await expect(page.getByRole('group', { name: 'Location' })).toContainText('Boltzmannstr')
    // Should show language
    await expect(page.getByRole('group', { name: 'Language' })).toContainText('English')
    // Should not require login — no login button or redirect
    await expect(page.getByRole('button', { name: /login|sign in/i })).not.toBeVisible({
      timeout: 2_000,
    })
  })

  test('private presentation detail page is not publicly accessible', async ({ page }) => {
    // Seeded private INTERMEDIATE presentation for thesis 1
    await navigateTo(page, '/presentations/00000000-0000-4000-e300-000000000001')

    // Private presentation should NOT show the thesis title publicly
    await expect(page.getByRole('heading', { name: /automated code review/i })).toBeHidden({
      timeout: 10_000,
    })

    // Should show an access denied or not found message
    await expect(
      page
        .getByText(/not found/i)
        .or(page.getByRole('alert'))
        .or(page.getByText(/access denied/i))
        .or(page.getByText(/login/i))
        .first(),
    ).toBeVisible({ timeout: 5_000 })
  })

  test('non-existent presentation shows appropriate error', async ({ page }) => {
    await navigateTo(page, '/presentations/00000000-0000-0000-0000-000000000000')

    // Should show not found or error state, not a blank page
    await expect(
      page
        .getByText(/not found/i)
        .or(page.getByRole('alert'))
        .first(),
    ).toBeVisible({ timeout: 15_000 })
  })
})
