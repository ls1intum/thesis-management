import { test, expect } from '@playwright/test'
import { authStatePath, navigateToDetail } from '../helpers'

// Issue #1643: the application detail view shows how many applications the
// student submitted to the same research group.
//
// c000-…-0040 is Student2's NOT_ASSESSED application in ASE (seed §42). In ASE,
// Student2 also has the ACCEPTED application of thesis 2 and an old REJECTED
// application that the data-retention spec may delete, so the total is not
// asserted. Student2's INTERVIEWING application (seed §41) belongs to DSA and
// must never be counted.
const APPLICATION_ID = '00000000-0000-4000-c000-000000000040'

test.describe('Application count badge — issue #1643', () => {
  test.use({ storageState: authStatePath('supervisor') })

  test('shows the student’s applications in this group and filters the list to them', async ({
    page,
  }) => {
    const heading = page.getByRole('heading', { name: /Student2 User/i })
    await navigateToDetail(page, `/applications/${APPLICATION_ID}`, heading)

    const badge = page.getByRole('link', { name: /^\d+ applications in this group$/i })
    await expect(badge).toBeVisible({ timeout: 15_000 })

    await badge.hover()
    const tooltip = page.getByRole('tooltip')
    await expect(tooltip).toBeVisible({ timeout: 5_000 })
    await expect(tooltip).toContainText(/Not assessed\s*1/)
    await expect(tooltip).toContainText(/Interviewing\s*0/)
    await expect(tooltip).toContainText(/Accepted\s*1/)

    // The default sidebar lists Student3's NOT_ASSESSED application on topic 1 (seed §42).
    await expect(page.getByText(/^Student3 User$/).first()).toBeVisible({ timeout: 15_000 })

    await badge.click()
    await expect(page).toHaveURL(new RegExp(`/applications/${APPLICATION_ID}\\?student=`))

    const clearButton = page.getByRole('button', { name: 'Clear student filter' })
    await expect(clearButton).toBeVisible({ timeout: 15_000 })
    await expect(page.getByText(/^Student3 User$/)).toHaveCount(0, { timeout: 15_000 })

    await clearButton.click()
    await expect(page).not.toHaveURL(/student=/)
    await expect(clearButton).not.toBeVisible()
    await expect(page.getByText(/^Student3 User$/).first()).toBeVisible({ timeout: 15_000 })
  })
})
