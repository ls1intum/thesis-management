import { test, expect } from '@playwright/test'
import { authStatePath, getSessionCookie, navigateTo } from '../helpers'

test.describe('Authentication - Unauthenticated', () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test('protected route shows login modal', async ({ page }) => {
    await page.goto('/dashboard')

    await expect(page).toHaveURL(/\/dashboard/)
    const loginModal = page.getByRole('dialog', { name: 'Log in' })
    await expect(loginModal).toBeVisible({ timeout: 30_000 })
    await expect(loginModal.getByRole('button', { name: 'Passkey' })).toBeVisible()
    await expect(loginModal.getByRole('button', { name: 'Log in' })).toBeVisible()
    await expect(page.locator('#kc-login')).toBeHidden()

    await page.keyboard.press('Escape')
    await expect(page).toHaveURL(/\/$/)
    await expect(loginModal).toBeHidden()
  })

  test('public landing page is accessible without login', async ({ page }) => {
    await navigateTo(page, '/')

    await expect(page.getByRole('heading', { name: 'Find a thesis topic' })).toBeVisible()
    // Should show the log in button in header, not user menu
    await expect(page.locator('header').getByText('Log in')).toBeVisible()
  })

  test('about page is accessible without login', async ({ page }) => {
    await navigateTo(page, '/about')

    await expect(
      page.getByRole('heading', { name: 'Thesis Management', exact: true }),
    ).toBeVisible()
  })
})

test.describe('Authentication - Student', () => {
  // Guards the setup project: if it logged in with another browser identity (User-Agent) than this project,
  // the server would end the stored session on first use and the app would silently sign in again, which replaces
  // the session cookie and would otherwise go unnoticed.
  test('the stored login session is accepted for the test browser', async ({ page, context }) => {
    const storedCookie = await getSessionCookie(context)
    expect(storedCookie).toBeDefined()

    await navigateTo(page, '/dashboard')
    await expect(page.getByRole('heading', { name: /dashboard/i })).toBeVisible({ timeout: 15_000 })

    expect((await getSessionCookie(context))?.value).toBe(storedCookie?.value)
  })

  test('can access dashboard and sees correct nav items', async ({ page }) => {
    await navigateTo(page, '/dashboard')

    await expect(page.getByRole('heading', { name: /dashboard/i })).toBeVisible({ timeout: 15_000 })
    // Student should see these nav items
    await expect(page.getByRole('link', { name: 'Dashboard' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Submit Application' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Browse Theses' })).toBeVisible()
    // Student should NOT see management nav items
    await expect(page.getByRole('link', { name: 'Review Applications' })).toBeHidden()
    await expect(page.getByRole('link', { name: 'Manage Topics' })).toBeHidden()
    await expect(page.getByRole('link', { name: 'Theses Overview' })).toBeHidden()
    await expect(page.getByRole('link', { name: 'Research Groups' })).toBeHidden()
    await expect(page.getByRole('link', { name: 'Interviews' })).toBeHidden()
  })

  test('header shows user menu when authenticated', async ({ page }) => {
    await navigateTo(page, '/dashboard')

    // Header should show app title and user avatar (not the log in button)
    await expect(page.getByText('Thesis Management').first()).toBeVisible()
    await expect(page.locator('header').getByText('Log in')).toBeHidden()

    // Footer links should be visible on authenticated pages too
    await expect(page.getByText('About')).toBeVisible()
    await expect(page.getByText('Imprint')).toBeVisible()
    await expect(page.getByText('Privacy')).toBeVisible()
  })
})

test.describe('Authentication - Supervisor', () => {
  test.use({ storageState: authStatePath('supervisor') })

  test('sees management nav items but not admin items', async ({ page }) => {
    await navigateTo(page, '/dashboard')

    await expect(page.getByRole('heading', { name: /dashboard/i })).toBeVisible({ timeout: 15_000 })
    const menu = page.getByRole('navigation', { name: 'Main' })
    // Supervisor should see management items
    await expect(menu.getByRole('link', { name: 'Review Applications' })).toBeVisible()
    await expect(menu.getByRole('link', { name: 'Manage Topics' })).toBeVisible()
    await expect(menu.getByRole('link', { name: 'Theses Overview' })).toBeVisible()
    await expect(menu.getByRole('link', { name: 'Interviews' })).toBeVisible()
    // Supervisor should NOT see Submit Application (hidden from supervisor/examiner)
    await expect(menu.getByRole('link', { name: 'Submit Application' })).toBeHidden()
    // Supervisor should NOT see admin-only items
    await expect(menu.getByRole('link', { name: 'Research Groups' })).toBeHidden()
  })
})

test.describe('Authentication - Examiner', () => {
  test.use({ storageState: authStatePath('examiner') })

  test('sees management nav items but not admin items', async ({ page }) => {
    await navigateTo(page, '/dashboard')

    await expect(page.getByRole('heading', { name: /dashboard/i })).toBeVisible({ timeout: 15_000 })
    const menu = page.getByRole('navigation', { name: 'Main' })
    // Examiner should see management items
    await expect(menu.getByRole('link', { name: 'Review Applications' })).toBeVisible()
    await expect(menu.getByRole('link', { name: 'Manage Topics' })).toBeVisible()
    await expect(menu.getByRole('link', { name: 'Theses Overview' })).toBeVisible()
    await expect(menu.getByRole('link', { name: 'Interviews' })).toBeVisible()
    // Examiner should NOT see Submit Application
    await expect(menu.getByRole('link', { name: 'Submit Application' })).toBeHidden()
    // Examiner should NOT see admin-only items
    await expect(menu.getByRole('link', { name: 'Research Groups' })).toBeHidden()
  })
})

test.describe('Authentication - Admin', () => {
  test.use({ storageState: authStatePath('admin') })

  test('sees all nav items including Research Groups', async ({ page }) => {
    await navigateTo(page, '/dashboard')

    await expect(page.getByRole('heading', { name: /dashboard/i })).toBeVisible({ timeout: 15_000 })
    await expect(page.getByRole('link', { name: 'Dashboard' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Review Applications' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Manage Topics' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Browse Theses' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Theses Overview' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Research Groups' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Administration' })).toBeVisible()
  })
})
