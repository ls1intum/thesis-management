import { test, expect } from '@playwright/test'
import { authStatePath, navigateTo } from '../helpers'

test.describe('Dashboard - Student', () => {
  test('shows dashboard with My Theses and My Applications', async ({ page }) => {
    await navigateTo(page, '/dashboard')

    await expect(page.getByRole('heading', { name: /dashboard/i })).toBeVisible({ timeout: 15_000 })
    // Student should see both dashboard sections
    await expect(page.getByRole('heading', { name: /my theses/i })).toBeVisible()
    await expect(page.getByRole('heading', { name: /my applications/i })).toBeVisible()

    // Student is assigned to thesis 1 (WRITING) and thesis 4 (FINISHED)
    await expect(page.getByText(/Automated Code Review/i).first()).toBeVisible({ timeout: 10_000 })
    await expect(page.getByText(/Monolith to Microservices/i).first()).toBeVisible({ timeout: 5_000 })

    // Verify thesis state badges are shown
    await expect(page.getByText('Writing').first()).toBeVisible()
    await expect(page.getByText('Finished').first()).toBeVisible()

    // Student has an ACCEPTED application for topic 1 — should show application data
    await expect(page.getByText(/accepted/i).first()).toBeVisible({ timeout: 10_000 })

    // Student should NOT see management-only sections
    await expect(page.getByRole('heading', { name: /review applications/i })).toBeHidden()
  })
})

test.describe('Dashboard - Supervisor', () => {
  test.use({ storageState: authStatePath('supervisor') })

  test('shows dashboard with My Theses and thesis data', async ({ page }) => {
    await navigateTo(page, '/dashboard')

    await expect(page.getByRole('heading', { name: /dashboard/i })).toBeVisible({ timeout: 15_000 })
    await expect(page.getByRole('heading', { name: /my theses/i })).toBeVisible()

    // Supervisor is assigned to thesis 1 (WRITING) and thesis 2 (PROPOSAL)
    await expect(page.getByText(/Automated Code Review/i).first()).toBeVisible({ timeout: 10_000 })
    await expect(page.getByText(/CI Pipeline Optimization/i).first()).toBeVisible({
      timeout: 5_000,
    })

    // Verify thesis state badges are displayed for supervisor's theses
    await expect(page.getByText('Writing').first()).toBeVisible()
    await expect(page.getByText('Proposal').first()).toBeVisible()

    // Supervisor should NOT see My Applications section (not a student)
    await expect(page.getByRole('heading', { name: /my applications/i })).toBeHidden()
  })
})

test.describe('Dashboard - Tasks and timeline', () => {
  test.use({ storageState: authStatePath('supervisor') })

  test('a task leads to the page where it can be done', async ({ page }) => {
    await navigateTo(page, '/dashboard')

    const tasks = page.getByRole('region', { name: 'Waiting for you' })
    await expect(tasks).toBeVisible({ timeout: 15_000 })
    const link = tasks.getByRole('link').first()
    const address = await link.getAttribute('href')
    await link.click()
    await expect(page).toHaveURL((url) => `${url.pathname}${url.search}` === address)
  })

  test('remembers the timeline and opens a preview from it', async ({ page }) => {
    await navigateTo(page, '/dashboard')

    const theses = page.getByRole('region', { name: 'My theses' })
    await theses.getByRole('button', { name: 'Timeline' }).click()
    const row = theses.getByRole('button', { name: /Automated Code Review/i })
    await expect(row).toBeVisible()

    await page.reload()
    await expect(row).toBeVisible({ timeout: 15_000 })

    await row.focus()
    await page.keyboard.press('Enter')
    const preview = page.getByRole('dialog', { name: /Automated Code Review/i })
    await expect(preview.getByRole('link', { name: 'Open thesis' })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(preview).toBeHidden()
  })
})

test.describe('Dashboard - Examiner', () => {
  test.use({ storageState: authStatePath('examiner') })

  test('shows dashboard with theses management view', async ({ page }) => {
    await navigateTo(page, '/dashboard')

    await expect(page.getByRole('heading', { name: /dashboard/i })).toBeVisible({ timeout: 15_000 })
    await expect(page.getByRole('heading', { name: /my theses/i })).toBeVisible()

    // The theses with the closest deadlines are shown first, the others on demand
    await page.getByRole('button', { name: /Show all \d+ theses/ }).click()

    // Examiner is assigned to thesis 1 (WRITING) and thesis 2 (PROPOSAL) as examiner
    await expect(page.getByText(/Automated Code Review/i).first()).toBeVisible({ timeout: 10_000 })
    await expect(page.getByText(/CI Pipeline Optimization/i).first()).toBeVisible({
      timeout: 5_000,
    })

    // Verify state badges
    await expect(page.getByText('Writing').first()).toBeVisible()
    await expect(page.getByText('Proposal').first()).toBeVisible()

    // Examiner should NOT see My Applications section (not a student)
    await expect(page.getByRole('heading', { name: /my applications/i })).toBeHidden()
  })
})

test.describe('Dashboard - Admin', () => {
  test.use({ storageState: authStatePath('admin') })

  test('admin can access dashboard', async ({ page }) => {
    await navigateTo(page, '/dashboard')

    await expect(page.getByRole('heading', { name: /dashboard/i })).toBeVisible({ timeout: 15_000 })
    // Admin dashboard should load without redirect
    await expect(page).toHaveURL(/\/dashboard/)

    // Admin should NOT see My Applications section (not a student)
    await expect(page.getByRole('heading', { name: /my applications/i })).toBeHidden()
  })
})
