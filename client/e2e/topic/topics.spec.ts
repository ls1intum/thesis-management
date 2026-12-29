import { test, expect } from '@playwright/test'
import { authStatePath, navigateTo } from '../helpers'

test.describe('Topics - Public landing page', () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test('topic search and filters work', async ({ page }) => {
    await navigateTo(page, '/')

    await expect(page.getByRole('heading', { name: 'Find a thesis topic' })).toBeVisible({
      timeout: 15_000,
    })
    // Search input is present
    const searchInput = page.getByRole('searchbox', { name: 'Search topics' })
    await expect(searchInput).toBeVisible()

    // Should show all 3 open seeded topics
    const topics = page.getByRole('list', { name: 'Topics', exact: true })
    await expect(topics.getByRole('link', { name: /^Automated Code Review/ })).toBeVisible()
    await expect(topics.getByRole('link', { name: /^Continuous Integration/ })).toBeVisible()
    await expect(topics.getByRole('link', { name: /^Real-Time Anomaly Detection/ })).toBeVisible()

    // Only the CI topic is offered as a bachelor thesis
    const typeFilter = page.getByRole('combobox', { name: 'Thesis type' })
    await typeFilter.click()
    await page.getByRole('option', { name: 'Bachelor Thesis' }).click()
    await page.keyboard.press('Escape')
    await expect(topics.getByRole('link', { name: /^Automated Code Review/ })).toBeHidden()
    await expect(topics.getByRole('link', { name: /^Continuous Integration/ })).toBeVisible()
    await expect(page).toHaveURL(/types=BACHELOR/)

    // The filter survives a reload and can be removed again
    await page.reload()
    await expect(typeFilter).toContainText('Bachelor Thesis')
    await typeFilter.click()
    await page.getByRole('option', { name: 'All', exact: true }).click()
    await page.keyboard.press('Escape')
    await expect(topics.getByRole('link', { name: /^Automated Code Review/ })).toBeVisible()
  })

  test('published theses can be read and downloaded', async ({ page }) => {
    await navigateTo(page, '/')
    await page.getByRole('button', { name: 'Published theses' }).click()
    await expect(page).toHaveURL(/view=published/)

    const theses = page.getByRole('list', { name: 'Published theses' })
    const thesis = theses.getByRole('listitem').first()
    await expect(thesis.getByRole('link', { name: /^Download / })).toBeVisible()
    const title = thesis.getByRole('heading').getByRole('button')
    const name = (await title.textContent()) ?? ''
    await title.click()
    await expect(page.getByRole('dialog', { name, exact: true })).toContainText('Abstract')
  })

  test('search filters topics by keyword', async ({ page }) => {
    await navigateTo(page, '/')

    await expect(page.getByRole('heading', { name: 'Find a thesis topic' })).toBeVisible({
      timeout: 15_000,
    })

    // Search for "Anomaly" — should filter to only the matching topic
    await page.getByRole('searchbox', { name: 'Search topics' }).fill('Anomaly')
    await expect(page.getByText(/Anomaly Detection/i).first()).toBeVisible({ timeout: 10_000 })

    // Other topics should be filtered out
    await expect(page.getByText(/Automated Code Review/i)).toBeHidden({ timeout: 3_000 })
  })

  test('the whole card opens the topic', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await navigateTo(page, '/')

    const card = page.getByRole('listitem', { name: /^Automated Code Review/ })
    const apply = card.getByRole('link', { name: /^Apply for / })
    await apply.scrollIntoViewIfNeeded()
    await expect(apply).toBeInViewport({ ratio: 1 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)

    // The corner of the card, away from its title, buttons and the link to the research group
    await card.click({ position: { x: 8, y: 8 } })
    await expect(page).toHaveURL(/\/topics\//)
  })
})

test.describe('Topics - Management (Examiner)', () => {
  test.use({ storageState: authStatePath('examiner') })

  test('manage topics page shows topic list with actions', async ({ page }) => {
    await navigateTo(page, '/topics')

    await expect(page.getByRole('heading', { name: /manage topics/i })).toBeVisible({
      timeout: 15_000,
    })
    // Create topic button should be visible for management
    await expect(page.getByRole('button', { name: 'Create Topic' })).toBeVisible()
    await expect(page.getByRole('columnheader', { name: 'Topic', exact: true })).toBeVisible()

    // Should show seeded topics belonging to examiner's group (ASE)
    await expect(page.getByText(/Automated Code Review/i).first()).toBeVisible({ timeout: 10_000 })
    await expect(page.getByText(/Continuous Integration/i).first()).toBeVisible({ timeout: 5_000 })
  })

  test('manage topics page fits on a phone', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await navigateTo(page, '/topics')

    const row = page.getByRole('row').filter({ hasText: /Automated Code Review/i })
    await expect(row).toBeVisible({ timeout: 15_000 })
    await expect(page.getByRole('button', { name: 'Create topic' })).toBeInViewport({ ratio: 1 })

    const menu = row.getByRole('button', { name: /^More actions for / })
    await menu.scrollIntoViewIfNeeded()
    await expect(menu).toBeInViewport({ ratio: 1 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  })

  test('topic detail page shows topic information and sections', async ({ page }) => {
    // Navigate to seeded open topic 1 (Automated Code Review)
    await navigateTo(page, '/topics/00000000-0000-4000-b000-000000000001')

    // Should show topic title
    await expect(page.getByRole('heading', { name: /automated code review/i })).toBeVisible({
      timeout: 15_000,
    })
    await expect(page.getByRole('region', { name: 'Problem statement' })).toContainText(
      'Manual code reviews are time-consuming',
    )

    const details = page.getByRole('region', { name: 'Details' })
    await expect(details.getByRole('group', { name: /^Thesis type/ })).toContainText('Master')
    await expect(details.getByRole('group', { name: /^Examiner/ })).toContainText('Examiner User')
    await expect(details.getByRole('group', { name: /^Supervisor/ })).toContainText(
      'Supervisor User',
    )

    // Staff of the research group see who applied and open the application from there
    const applications = page.getByRole('region', { name: 'Applications' })
    await applications.getByRole('table').getByRole('link').first().click()
    await expect(page).toHaveURL(/\/applications\/[0-9a-f-]+$/)
  })

  test('topic detail for CI Pipeline topic shows multiple thesis types', async ({ page }) => {
    // Topic 2: CI Pipeline Optimization, has BACHELOR + MASTER types
    await navigateTo(page, '/topics/00000000-0000-4000-b000-000000000002')

    await expect(page.getByRole('heading', { name: /continuous integration/i })).toBeVisible({
      timeout: 15_000,
    })
    // Should show problem statement from seed
    await expect(page.getByText(/CI pipelines in large projects/i).first()).toBeVisible()
    // Should show both thesis types
    await expect(page.getByText(/bachelor/i).first()).toBeVisible()
    await expect(page.getByText(/master/i).first()).toBeVisible()
  })
})

test.describe('Topics - Student view', () => {
  test('topic detail page shows topic info and apply button for student', async ({ page }) => {
    // Student viewing an open topic (CI Pipeline Optimization)
    await navigateTo(page, '/topics/00000000-0000-4000-b000-000000000002')

    // Should show topic title
    await expect(page.getByRole('heading', { name: /continuous integration/i })).toBeVisible({
      timeout: 15_000,
    })

    await expect(page.getByRole('region', { name: 'Problem statement' })).toBeVisible()
    await expect(page.getByRole('region', { name: 'Applications' })).toHaveCount(0)

    await page.getByRole('link', { name: 'Apply', exact: true }).click()
    await expect(page).toHaveURL(/\/submit-application\/00000000-0000-4000-b000-000000000002$/)
  })
})
