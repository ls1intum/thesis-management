import { test, expect, Page } from '@playwright/test'
import { appears, authStatePath, navigateTo, toast } from '../helpers'

// Active interview process for topic 3 (Anomaly Detection), DSA group
const ACTIVE_PROCESS_ID = '00000000-0000-4000-e600-000000000001'
const BOOKING_URL = `/interview_booking/${ACTIVE_PROCESS_ID}`

async function cancelBooking(page: Page) {
  await page.getByRole('button', { name: 'Cancel interview' }).click()
  const dialog = page.getByRole('dialog').or(page.getByRole('alertdialog'))
  await dialog.getByRole('button', { name: 'Cancel interview' }).click()
  await expect(dialog).toBeHidden({ timeout: 15_000 })
  await expect(page.getByRole('heading', { name: 'Choose your interview slot' })).toBeVisible({
    timeout: 15_000,
  })
}

async function bookFirstSlot(page: Page) {
  const slots = page.getByRole('region', { name: 'Free slots' }).getByRole('radio')
  await expect(slots.first()).toBeAttached({ timeout: 10_000 })
  await slots.first().check()
  await page.getByRole('button', { name: 'Book interview' }).click()
  await expect(page.getByRole('heading', { name: 'Interview scheduled' })).toBeVisible({
    timeout: 30_000,
  })
}

test.describe('Interview Slot Booking - Full Flow', () => {
  // student2 has an INTERVIEWING application and interviewee record for process 1
  // but NO booked slot — ready to book and then cancel
  test.use({ storageState: authStatePath('student2') })
  test.describe.configure({ mode: 'serial' })

  test('student books an available interview slot', async ({ page }) => {
    test.setTimeout(90_000)

    await navigateTo(page, BOOKING_URL)

    // A failed earlier run may have left a booking
    if (await appears(page.getByRole('heading', { name: 'Interview scheduled' }), 15_000)) {
      await cancelBooking(page)
    }

    await expect(page.getByRole('heading', { name: 'Choose your interview slot' })).toBeVisible({
      timeout: 10_000,
    })
    await expect(page.getByRole('region', { name: 'Thesis topic' })).toContainText(
      /Anomaly Detection/i,
    )

    // Booking without a time says what is missing
    const slots = page.getByRole('region', { name: 'Free slots' }).getByRole('radio')
    await expect(slots.first()).toBeAttached({ timeout: 10_000 })
    await page.getByRole('button', { name: 'Book interview' }).click()
    await expect(page.getByText('Choose a time first.')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Interview scheduled' })).toBeHidden()

    await bookFirstSlot(page)

    await expect(toast(page, 'Interview booked')).toBeVisible()
    await expect(page.getByText('You have booked an interview slot.')).toBeVisible()
    await expect(page.getByRole('region', { name: 'Thesis topic' })).toContainText(
      'Data Science and Analytics',
    )

    const interview = page.getByRole('region', { name: 'Your interview' })
    await expect(interview.getByRole('group', { name: 'Date' })).toBeVisible()
    await expect(interview.getByRole('group', { name: 'Location' })).toContainText(/Boltzmannstr/i)
    await expect(page.getByRole('button', { name: 'Cancel interview' })).toBeVisible()
  })

  test('student cancels booked slot and returns to selection', async ({ page }) => {
    test.setTimeout(90_000)

    await navigateTo(page, BOOKING_URL)

    // A retry may have cancelled the booking of the first test already
    if (await appears(page.getByRole('heading', { name: 'Choose your interview slot' }), 15_000)) {
      await bookFirstSlot(page)
    }
    await expect(page.getByRole('heading', { name: 'Interview scheduled' })).toBeVisible({
      timeout: 10_000,
    })

    await cancelBooking(page)

    // The slots are offered again and none is chosen
    const slots = page.getByRole('region', { name: 'Free slots' }).getByRole('radio')
    await expect(slots.first()).toBeAttached({ timeout: 10_000 })
    await expect(
      page.getByRole('region', { name: 'Free slots' }).getByRole('radio', { checked: true }),
    ).toHaveCount(0)
  })
})
