import { test, expect } from '@playwright/test'
import { appears, authStatePath, navigateTo, toast } from '../helpers'

const INTERVIEW_PROCESS_ID = '00000000-0000-4000-e600-000000000001' // Topic 3, DSA group, active

test.describe('Interview Process Workflow - Examiner Creates Process', () => {
  test.use({ storageState: authStatePath('examiner') })

  test('examiner can create interview process', async ({ page }) => {
    test.setTimeout(120_000)

    await navigateTo(page, '/interviews')
    await expect(page.getByRole('heading', { name: 'Interviews', exact: true })).toBeVisible({
      timeout: 30_000,
    })

    // Guard: if the process was already created on a previous attempt, verify and return
    const alreadyCreated = await appears(page.getByText('E2E Gap5: Interview Topic'), 3_000)
    if (alreadyCreated) {
      await expect(page.getByText('E2E Gap5: Interview Topic')).toBeVisible()
      return
    }

    await page.getByRole('button', { name: 'New interview process' }).click()
    const dialog = page.getByRole('dialog', { name: 'Create interview process' })
    await expect(dialog).toBeVisible({ timeout: 5_000 })

    // Search for Topic 9. The options are at the end of the page, not inside of the dialog
    await dialog.getByRole('combobox', { name: 'Topic' }).fill('E2E Gap5')
    await page.getByRole('option', { name: /E2E Gap5: Interview Topic/ }).click({ timeout: 15_000 })

    // Wait for applicants to load
    await expect(dialog.getByRole('checkbox', { name: /Student4/i })).toBeVisible({
      timeout: 15_000,
    })
    await expect(dialog.getByRole('checkbox', { name: /Student5/i })).toBeVisible()

    await dialog.getByRole('button', { name: 'Select all' }).click()
    await expect(dialog.getByText('2 selected')).toBeVisible({ timeout: 5_000 })

    await dialog.getByRole('button', { name: 'Create interview process' }).click()
    await expect(toast(page, 'Interview process created successfully.')).toBeVisible({
      timeout: 15_000,
    })

    // Verify modal closes
    await expect(dialog).not.toBeVisible({ timeout: 5_000 })
  })
})

test.describe('Interview Process Workflow - Student Views Booking', () => {
  test('student can view interview booking page', async ({ browser }) => {
    const context = await browser.newContext({ storageState: authStatePath('student4') })
    const page = await context.newPage()

    try {
      await navigateTo(page, `/interview_booking/${INTERVIEW_PROCESS_ID}`)

      // student4 has a booked slot — verify booking confirmation heading
      await expect(page.getByRole('heading', { name: 'Interview scheduled' })).toBeVisible({
        timeout: 30_000,
      })

      // Verify booking confirmation text
      await expect(page.getByText('You have booked an interview slot.')).toBeVisible()

      // Verify thesis topic information is displayed
      await expect(page.getByRole('region', { name: 'Thesis topic' })).toBeVisible()

      await expect(page.getByRole('button', { name: 'Cancel interview' })).toBeVisible()
    } finally {
      await context.close()
    }
  })
})
