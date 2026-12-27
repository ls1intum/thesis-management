import { test, expect } from '@playwright/test'
import { authStatePath, navigateTo } from '../helpers'

// Active interview process for topic 3 (Anomaly Detection), DSA group
const ACTIVE_PROCESS_ID = '00000000-0000-4000-e600-000000000001'
const BOOKING_URL = `/interview_booking/${ACTIVE_PROCESS_ID}`

test.describe('Interview Booking - Student with existing booking', () => {
  // student4 has a booked slot (slot e800-...01) for process 1
  test.use({ storageState: authStatePath('student4') })

  test('student4 sees their booked interview with topic info and cancel option', async ({
    page,
  }) => {
    test.setTimeout(60_000)

    await navigateTo(page, BOOKING_URL)

    await expect(page.getByRole('heading', { name: 'Interview scheduled' })).toBeVisible({
      timeout: 30_000,
    })
    await expect(page.getByText('You have booked an interview slot.')).toBeVisible()

    const topic = page.getByRole('region', { name: 'Thesis topic' })
    await expect(topic.getByRole('group', { name: 'Title' })).toContainText(/Anomaly Detection/i)
    await expect(topic.getByRole('group', { name: 'Research group' })).toContainText(
      'Data Science and Analytics',
    )
    await expect(topic.getByRole('group', { name: 'Supervisor' })).toBeVisible()
    await expect(topic.getByRole('group', { name: 'Examiner' })).toBeVisible()

    const interview = page.getByRole('region', { name: 'Your interview' })
    await expect(interview.getByRole('group', { name: 'Date' })).toBeVisible()
    await expect(interview.getByRole('group', { name: 'Time' })).toContainText('45 min')
    // The seeded slot has a room and a link
    const location = interview.getByRole('group', { name: 'Location' })
    await expect(location).toContainText(/Boltzmannstr/i)
    await expect(location.getByRole('link', { name: 'Online meeting' })).toHaveAttribute(
      'href',
      'https://tum-live.de/w/interview-3',
    )

    await expect(page.getByRole('heading', { name: 'Do you need another time?' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Cancel interview' })).toBeVisible()
  })
})

test.describe('Interview Booking - Student without booking', () => {
  // student is not one of the interviewees of the active process 1, so there is never a booking
  test.use({ storageState: authStatePath('student') })

  test('student sees slot selection interface for active interview process', async ({ page }) => {
    test.setTimeout(60_000)

    await navigateTo(page, BOOKING_URL)

    await expect(page.getByRole('heading', { name: 'Choose your interview slot' })).toBeVisible({
      timeout: 30_000,
    })
    await expect(page.getByRole('region', { name: 'Thesis topic' })).toBeVisible()

    const slots = page.getByRole('region', { name: 'Free slots' }).getByRole('radio')
    await expect(slots.first()).toBeAttached({ timeout: 10_000 })

    // Booking without a time says what is missing
    await page.getByRole('button', { name: 'Book interview' }).click()
    await expect(page.getByText('Choose a time first.')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Interview scheduled' })).toBeHidden()
  })
})

test.describe('Interview Booking - Completed process', () => {
  // Process 2 (topic 1) is completed
  test.use({ storageState: authStatePath('student') })

  test('completed interview process shows completion message', async ({ page }) => {
    const completedProcessId = '00000000-0000-4000-e600-000000000002'

    await navigateTo(page, `/interview_booking/${completedProcessId}`)

    await expect(page.getByRole('heading', { name: 'Interview process completed' })).toBeVisible({
      timeout: 30_000,
    })
    await expect(page.getByText(/marked as completed/i)).toBeVisible()

    // Neither slots nor a way to book them
    await expect(page.getByRole('radio')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Book interview' })).toBeHidden()
  })
})
