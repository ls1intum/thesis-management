import { test, expect } from '@playwright/test'
import { authStatePath, navigateTo, navigateToDetail } from '../helpers'

test.describe('Applications - Student', () => {
  test('applying starts with the choice of a topic', async ({ page }) => {
    await navigateTo(page, '/submit-application')

    await expect(page).toHaveURL(/\/submit-application/)
    await expect(page.getByRole('heading', { name: 'Submit application', level: 1 })).toBeVisible({
      timeout: 15_000,
    })
    await expect(
      page.getByRole('navigation', { name: 'Steps' }).locator('[aria-current="step"]'),
    ).toContainText('Topic')

    // Should show available open topics from seed data
    await expect(page.getByText(/Continuous Integration/i).first()).toBeVisible({ timeout: 10_000 })
    await expect(page.getByText(/Anomaly Detection/i).first()).toBeVisible({ timeout: 5_000 })

    // Should NOT show draft topics (Gamification is DRAFT state)
    await expect(page.getByText(/Gamification/i)).toBeHidden({ timeout: 2_000 })

    // Should NOT show closed topics (Migration Strategies is CLOSED)
    await expect(page.getByText(/Migration Strategies from Monolith/i)).toBeHidden({
      timeout: 2_000,
    })
  })

  test('submit application with pre-selected topic navigates to correct URL', async ({ page }) => {
    // Navigate with topic pre-selected (CI Pipeline Optimization)
    await navigateTo(page, '/submit-application/00000000-0000-4000-b000-000000000002')

    await expect(page).toHaveURL(/\/submit-application\/00000000/)

    await expect(page.getByRole('heading', { name: 'Your information' })).toBeVisible({
      timeout: 15_000,
    })
  })

  test('dashboard shows student applications section with data', async ({ page }) => {
    await navigateTo(page, '/dashboard')

    await expect(page.getByRole('heading', { name: /dashboard/i })).toBeVisible({ timeout: 30_000 })
    // Student should see My Applications section
    await expect(page.getByRole('heading', { name: /my applications/i })).toBeVisible({
      timeout: 15_000,
    })

    // Student has a seeded application (ACCEPTED) — should show application data
    await expect(page.getByText(/accepted/i).first()).toBeVisible({ timeout: 10_000 })
  })
})

test.describe('Applications - Supervisor review', () => {
  test.use({ storageState: authStatePath('supervisor') })

  test('review page loads with the list of applications and the search', async ({ page }) => {
    await navigateTo(page, '/applications')

    await expect(page).toHaveURL(/\/applications/)
    await expect(page.getByRole('heading', { name: 'Review applications', level: 1 })).toBeVisible({
      timeout: 15_000,
    })
    const searchInput = page.getByPlaceholder(/search applications/i)
    await expect(searchInput).toBeVisible({ timeout: 15_000 })

    // Should show application data from seed
    await expect(
      page.getByRole('list', { name: 'Applications' }).getByRole('button').first(),
    ).toContainText(/Student/, { timeout: 10_000 })

    // Supervisor should NOT see Submit Application link (not a student)
    await expect(page.getByRole('link', { name: 'Submit Application' })).toBeHidden()
  })

  // Regression for #1136: typing into the search field after deselecting the
  // default filters used to throw "e.currentTarget is null" because the
  // setState updater read currentTarget after the browser had released the
  // synthetic event. The page would white-screen until reload.
  test('search field does not crash when filters are cleared (#1136)', async ({ page }) => {
    const pageErrors: Error[] = []
    page.on('pageerror', (error) => pageErrors.push(error))

    await navigateTo(page, '/applications')

    const searchInput = page.getByPlaceholder(/search applications/i)
    await expect(searchInput).toBeVisible({ timeout: 15_000 })

    // The supervisor lands on the page with their own topics and applications that are not assessed
    for (const [name, all] of [
      ['State', 'All'],
      ['Topic', 'All topics'],
    ]) {
      const filter = page.getByRole('combobox', { name, exact: true })
      await filter.click()
      await page.getByRole('option', { name: all, exact: true }).click()
      await page.keyboard.press('Escape')
      await expect(filter).toHaveText(`${name}: All`)
    }

    // Type into the search input — this is what crashed the app pre-fix.
    await searchInput.click()
    await searchInput.fill('alice')
    await expect(searchInput).toHaveValue('alice')

    // The list (and search input) must still be mounted — i.e. no white
    // screen — and no unhandled exception should have reached the page.
    await expect(searchInput).toBeVisible()
    expect(pageErrors, pageErrors.map((e) => e.message).join('\n')).toHaveLength(0)
  })
})

test.describe('Applications - Examiner review', () => {
  test.use({ storageState: authStatePath('examiner') })

  test('review page shows search and application list', async ({ page }) => {
    await navigateTo(page, '/applications')

    await expect(page).toHaveURL(/\/applications/)
    await expect(page.getByPlaceholder(/search applications/i)).toBeVisible({ timeout: 15_000 })

    // Should show applications from seed data
    await expect(
      page.getByRole('list', { name: 'Applications' }).getByRole('button').first(),
    ).toContainText(/Student/, { timeout: 10_000 })

    // Examiner should NOT see Submit Application link (not a student)
    await expect(page.getByRole('link', { name: 'Submit Application' })).toBeHidden()
  })

  test('application detail shows student data and topic information', async ({ page }) => {
    test.setTimeout(120_000)
    // Navigate to ACCEPTED application: student on topic 1 (stable across re-runs)
    const heading = page.getByRole('heading', { name: 'Student User' })
    await navigateToDetail(page, '/applications/00000000-0000-4000-c000-000000000001', heading)

    // The title of the topic shows its details
    const topic = page.getByRole('button', {
      name: 'Automated Code Review Using Large Language Models',
      exact: true,
    })
    await expect(topic).toHaveAttribute('aria-expanded', 'false')
    await topic.click()
    await expect(page.getByText(/^Problem statement$/)).toBeVisible()

    // Motivation section with actual content from seed data
    await expect(page.getByRole('heading', { name: 'Motivation' })).toBeVisible()
    await expect(page.getByText(/passionate about LLMs/)).toBeVisible()

    // Student detail values from seed data
    await expect(page.getByText('student@test.local')).toBeVisible()
    await expect(page.getByText('Computer Science')).toBeVisible()

    // Application state
    await expect(page.getByText('Accepted').first()).toBeVisible()
  })

  test('NOT_ASSESSED application detail shows pending state', async ({ page }) => {
    test.setTimeout(90_000)
    // App 4: student4 on topic 1, NOT_ASSESSED
    const heading = page.getByRole('heading', { name: 'Student4 User' })
    await navigateToDetail(page, '/applications/00000000-0000-4000-c000-000000000004', heading)

    // Should show student4's email
    await expect(page.getByText('student4@test.local')).toBeVisible()

    // Topic should be LLM Code Review
    await expect(
      page.getByRole('button', {
        name: 'Automated Code Review Using Large Language Models',
        exact: true,
      }),
    ).toBeVisible()

    // Application state should be NOT_ASSESSED (displayed as "Not assessed")
    await expect(page.getByText(/not assessed/i).first()).toBeVisible({ timeout: 5_000 })
  })
})
