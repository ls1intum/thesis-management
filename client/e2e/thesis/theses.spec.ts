import { test, expect, type Page } from '@playwright/test'
import { authStatePath, navigateTo } from '../helpers'

const phases = (page: Page) => page.getByRole('navigation', { name: 'Phases' })

const openMenu = (page: Page) =>
  page.getByRole('button', { name: 'More actions for this thesis' }).click()

test.describe('Theses - Browse (Student)', () => {
  test('browse theses page shows heading and table', async ({ page }) => {
    await navigateTo(page, '/theses')

    await expect(page.getByRole('heading', { name: /browse theses/i })).toBeVisible({
      timeout: 15_000,
    })
    // Student should NOT see create thesis button
    await expect(page.getByRole('button', { name: /create/i })).toBeHidden()

    // Should show thesis data from seed — student is assigned to thesis 1 (WRITING)
    await expect(page.getByText(/Automated Code Review/i).first()).toBeVisible({ timeout: 10_000 })

    // Student is also assigned to thesis 4 (FINISHED) — should see it
    await expect(page.getByText(/Monolith to Microservices/i).first()).toBeVisible({
      timeout: 5_000,
    })

    // Should show state badges for visible theses
    await expect(page.getByText('Writing').first()).toBeVisible()
  })
})

test.describe('Theses - Browse (Examiner)', () => {
  test.use({ storageState: authStatePath('examiner') })

  test('browse theses page shows create button and thesis list', async ({ page }) => {
    await navigateTo(page, '/theses')

    await expect(page.getByRole('heading', { name: /browse theses/i })).toBeVisible({
      timeout: 30_000,
    })
    // Examiner should see create thesis button
    await expect(page.getByRole('button', { name: /create/i }).first()).toBeVisible({
      timeout: 10_000,
    })

    // Should show seeded theses assigned to examiner
    await expect(page.getByText(/Automated Code Review/i).first()).toBeVisible({ timeout: 10_000 })
    await expect(page.getByText(/CI Pipeline Optimization/i).first()).toBeVisible({
      timeout: 5_000,
    })

    // Should show state badges
    await expect(page.getByText('Writing').first()).toBeVisible()
    await expect(page.getByText('Proposal').first()).toBeVisible()
  })
})

test.describe('Theses - Overview (Examiner)', () => {
  test.use({ storageState: authStatePath('examiner') })

  test('theses overview shows management view with thesis data', async ({ page }) => {
    await navigateTo(page, '/overview')

    await expect(page.getByRole('heading', { name: /theses overview/i })).toBeVisible({
      timeout: 15_000,
    })
    // Should show thesis entries from seed data
    await expect(page.getByText(/Automated Code Review/i).first()).toBeVisible({ timeout: 10_000 })

    // Should also show thesis 2 (PROPOSAL state)
    await expect(page.getByText(/CI Pipeline Optimization/i).first()).toBeVisible({
      timeout: 5_000,
    })

    // Should show state badges in overview
    await expect(page.getByText('Writing').first()).toBeVisible()
    await expect(page.getByText('Proposal').first()).toBeVisible()
  })
})

test.describe('Theses - Detail page (Supervisor)', () => {
  test.use({ storageState: authStatePath('supervisor') })

  test('thesis detail starts with the current phase of a WRITING thesis', async ({ page }) => {
    // Thesis 1: WRITING state, "Automated Code Review Using LLMs"
    await navigateTo(page, '/theses/00000000-0000-4000-d000-000000000001')

    await expect(
      page.getByRole('heading', { name: /automated code review/i, level: 1 }),
    ).toBeVisible({
      timeout: 15_000,
    })
    await expect(page.getByRole('link', { name: 'All theses' })).toBeVisible()

    // The bar says how far the thesis is; later phases cannot be opened yet
    await expect(phases(page).getByRole('link', { name: 'Done: Proposal' })).toBeVisible()
    await expect(phases(page).getByRole('link', { name: 'Current phase: Thesis' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    await expect(phases(page).getByRole('link', { name: 'Presentation' })).toBeVisible()
    await expect(phases(page).getByText('After submission')).toBeVisible()
    await expect(phases(page).getByRole('link', { name: 'Assessment' })).toHaveCount(0)

    // The side column
    await expect(page.getByRole('region', { name: 'Submission deadline' })).toBeVisible()
    await expect(page.getByRole('region', { name: 'Internal comments' })).toBeVisible()
    const details = page.getByRole('region', { name: 'Details' })
    await expect(details.getByRole('group', { name: 'German title' })).toBeVisible()
    await expect(details.getByRole('group', { name: 'Abstract' })).toBeVisible()

    // Supervisors see more about the student
    const people = page.getByRole('region', { name: 'People' })
    await people.getByRole('button', { name: /Student$/ }).click()
    await expect(people.getByRole('group', { name: 'University ID' })).toBeVisible()
    await expect(people.getByLabel('Credits for the thesis')).toBeVisible()

    await openMenu(page)
    await expect(page.getByRole('menuitem', { name: 'Configuration' })).toBeVisible()
    await expect(page.getByRole('menuitem', { name: 'Download all files' })).toBeVisible()
    await expect(page.getByRole('menuitem', { name: 'Close thesis' })).toBeVisible()
  })

  test('the chosen phase is part of the address', async ({ page }) => {
    await navigateTo(page, '/theses/00000000-0000-4000-d000-000000000001')

    const proposal = phases(page).getByRole('link', { name: 'Proposal' })
    await proposal.click({ timeout: 15_000 })
    await expect(page).toHaveURL(/\?phase=proposal$/)

    await page.reload()
    await expect(proposal).toHaveAttribute('aria-current', 'page', { timeout: 15_000 })
  })

  test('thesis detail shows PROPOSAL state thesis', async ({ page }) => {
    // Thesis 2: PROPOSAL state, "CI Pipeline Optimization"
    await navigateTo(page, '/theses/00000000-0000-4000-d000-000000000002')

    await expect(page.getByRole('heading', { name: /CI Pipeline Optimization/i })).toBeVisible({
      timeout: 15_000,
    })

    await expect(
      phases(page).getByRole('link', { name: 'Current phase: Proposal' }),
    ).toHaveAttribute('aria-current', 'page')
    await openMenu(page)
    await expect(page.getByRole('menuitem', { name: 'Configuration' })).toBeVisible()
  })
})

test.describe('Theses - Detail page (Student)', () => {
  test('student can view their own thesis with expected content', async ({ page }) => {
    // Student is assigned to thesis 1 (WRITING)
    await navigateTo(page, '/theses/00000000-0000-4000-d000-000000000001')

    await expect(page.getByRole('heading', { name: /automated code review/i })).toBeVisible({
      timeout: 15_000,
    })

    await expect(phases(page).getByRole('link', { name: 'Proposal' })).toBeVisible()
    await expect(phases(page).getByRole('link', { name: 'Presentation' })).toBeVisible()
    await expect(page.getByRole('region', { name: 'Submission deadline' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Edit details' })).toBeVisible()

    // Students see who takes part, but no data about people, no comments of supervisors and no assessment
    const people = page.getByRole('region', { name: 'People' })
    await expect(people).toBeVisible()
    await expect(people.getByRole('button')).toHaveCount(0)
    await expect(page.getByRole('region', { name: 'Internal comments' })).toHaveCount(0)
    await expect(phases(page).getByText('Assessment', { exact: true })).toHaveCount(0)

    // Only supervisors and examiners can configure or close a thesis
    await openMenu(page)
    await expect(page.getByRole('menuitem', { name: 'Download all files' })).toBeVisible()
    await expect(page.getByRole('menuitem')).toHaveCount(1)
  })

  test('student navigating to configuration URL is redirected to the thesis page', async ({
    page,
  }) => {
    await navigateTo(page, '/theses/00000000-0000-4000-d000-000000000001/configuration')

    // Redirect lands the student back on the main thesis page
    await expect(page).toHaveURL(/\/theses\/00000000-0000-4000-d000-000000000001$/, {
      timeout: 15_000,
    })
    await expect(page.getByRole('heading', { name: /automated code review/i })).toBeVisible({
      timeout: 15_000,
    })
  })
})

test.describe('Theses - Detail page (Examiner2)', () => {
  test.use({ storageState: authStatePath('examiner2') })

  test('examiner2 can view thesis 3 (ASSESSED state)', async ({ page }) => {
    // Thesis 3: ASSESSED state, "Online Anomaly Detection in IoT Sensor Streams"
    await navigateTo(page, '/theses/00000000-0000-4000-d000-000000000003')

    await expect(page.getByRole('heading', { name: /anomaly detection/i })).toBeVisible({
      timeout: 15_000,
    })

    await expect(phases(page).getByRole('link', { name: 'Proposal' })).toBeVisible()
    await expect(phases(page).getByRole('link', { name: 'Done: Assessment' })).toBeVisible()
    await openMenu(page)
    await expect(page.getByRole('menuitem', { name: 'Configuration' })).toBeVisible()
  })
})

test.describe('Theses - Dashboard integration', () => {
  test.use({ storageState: authStatePath('examiner') })

  test('examiner dashboard shows My Theses section with thesis data', async ({ page }) => {
    await navigateTo(page, '/dashboard')

    await expect(page.getByRole('heading', { name: /dashboard/i })).toBeVisible({ timeout: 15_000 })
    await expect(page.getByRole('heading', { name: /my theses/i })).toBeVisible()

    // Should show thesis from seed data where examiner is assigned
    await expect(page.getByText(/Automated Code Review/i)).toBeVisible({ timeout: 10_000 })
  })
})
