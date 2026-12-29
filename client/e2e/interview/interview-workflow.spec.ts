import { test, expect } from '@playwright/test'
import { authStatePath, navigateTo } from '../helpers'

const INTERVIEW_PROCESS_ID = '00000000-0000-4000-e600-000000000001' // Topic 3, DSA group, active
const INTERVIEWEE_ID = '00000000-0000-4000-e700-000000000001' // student4, NULL score

test.describe('Interview Workflow', () => {
  test.use({ storageState: authStatePath('examiner2') })

  test('examiner can view interview process and score an interviewee', async ({ page }) => {
    // Navigate directly to the interviewee assessment page
    await navigateTo(page, `/interviews/${INTERVIEW_PROCESS_ID}/interviewee/${INTERVIEWEE_ID}`)

    await expect(page.getByRole('heading', { name: /Interview with Student4 User/i })).toBeVisible({
      timeout: 15_000,
    })
    const assessment = page.getByRole('region', { name: 'Assessment' })
    await expect(assessment).toBeVisible()

    const score = assessment.getByRole('radio', { name: 'Great candidate' })
    await score.check()
    await expect(score).toBeChecked()

    const noteEditor = assessment.getByRole('textbox', { name: 'Interview note' })
    await noteEditor.click()
    const modifier = process.platform === 'darwin' ? 'Meta' : 'Control'
    await page.keyboard.press(`${modifier}+a`)
    await page.keyboard.type(
      'Good understanding of streaming concepts and anomaly detection methods.',
    )

    // The assessment is saved by itself a moment after the last change
    await expect(assessment.getByText('Saved', { exact: true })).toBeVisible({ timeout: 10_000 })
  })

  test('examiner can add slots in the dialog of the interview process', async ({ page }) => {
    await navigateTo(page, `/interviews/${INTERVIEW_PROCESS_ID}`)

    await expect(page.getByRole('heading', { name: 'Interview management' })).toBeVisible({
      timeout: 15_000,
    })

    // Seeded interviewees for process 1: student4 (NULL score) and student5 (scored 45)
    const interviewees = page.getByRole('list', { name: 'Interviewees' })
    await expect(interviewees.getByRole('link', { name: /Student4/i })).toBeVisible({
      timeout: 10_000,
    })
    await expect(interviewees.getByRole('link', { name: /Student5/i })).toBeVisible()

    await page.getByRole('button', { name: 'Add or edit slots' }).click()
    const dialog = page.getByRole('dialog', { name: 'Add or edit slots' })
    await expect(dialog).toBeVisible({ timeout: 5_000 })

    const lengths = dialog.getByRole('group', { name: 'Interview length' }).last()
    await expect(lengths.getByRole('button', { name: '30 min' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await lengths.getByRole('button', { name: '45 min' }).click()

    // The seeded slots are within the next days, so this day has none
    const calendar = dialog.getByRole('group', { name: 'Days with interviews' })
    await calendar.getByRole('button', { name: 'Next month' }).click()
    await calendar.getByRole('button', { name: 'Next month' }).click()
    const day = calendar.getByRole('button', { name: /^Wednesday/ }).nth(1)
    await day.click()
    await expect(day).toHaveAttribute('aria-pressed', 'true')

    // It is the last one of the chosen days
    await dialog.getByRole('button', { name: 'Add slot', exact: true }).last().click()
    await dialog.getByRole('combobox', { name: 'Start time' }).last().fill('09:00')
    await expect(dialog.getByText('09:00 - 09:45').last()).toBeVisible()
    await expect(dialog.getByRole('button', { name: 'Save slots' })).toBeEnabled()

    // Nothing is saved without the button
    await dialog.getByRole('button', { name: 'Discard', exact: true }).click()
    await expect(dialog).toBeHidden({ timeout: 3_000 })
  })

  test('interview process page shows slots and the states of interviewees', async ({ page }) => {
    await navigateTo(page, `/interviews/${INTERVIEW_PROCESS_ID}`)

    const slots = page.getByRole('region', { name: 'Interview slots' })
    await expect(slots).toBeVisible({ timeout: 15_000 })
    await expect(slots.getByRole('button', { name: 'Add or edit slots' })).toBeEnabled()
    await expect(slots.getByRole('button', { name: 'Subscribe to calendar' })).toBeVisible()

    await expect(page.getByRole('heading', { name: 'Interviewees', exact: true })).toBeVisible()

    const states = page.getByRole('group', { name: 'State', exact: true })
    for (const state of ['All', 'Uncontacted', 'Invited', 'Scheduled', 'Completed']) {
      await expect(states.getByRole('button', { name: state, exact: true })).toBeVisible()
    }
  })
  test('calendar address shows the interviewees until it is replaced', async ({
    page,
    playwright,
  }) => {
    await navigateTo(page, `/interviews/${INTERVIEW_PROCESS_ID}`)
    await page.getByRole('button', { name: 'Subscribe to calendar' }).click({ timeout: 15_000 })

    const address = page
      .getByRole('dialog', { name: 'Subscribe to calendar' })
      .getByRole('group', { name: 'Calendar address' })
      .getByText(/\/interviews\/personal\//)
    await expect(address).toBeVisible()
    const url = await address.innerText()

    // Calendar apps cannot log in
    const calendarApp = await playwright.request.newContext({
      storageState: { cookies: [], origins: [] },
    })
    const calendar = await calendarApp.get(url)
    expect(calendar.status()).toBe(200)
    expect((await calendar.text()).replace(/\r?\n[ \t]/g, '')).toMatch(/Interviewee: \w+ User/)

    await page.getByRole('button', { name: 'Create new address' }).click()
    await expect(address).not.toHaveText(url)
    expect((await calendarApp.get(url)).status()).toBe(404)
    expect((await calendarApp.get(await address.innerText())).status()).toBe(200)
    await calendarApp.dispose()
  })
})
