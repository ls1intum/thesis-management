import { test, expect, Page } from '@playwright/test'
import { authStatePath, hideDevServerOverlay, navigateTo } from '../helpers'

const ASE_GROUP_ID = '00000000-0000-4000-a000-000000000001'
const ASE_SETTINGS_URL = `/research-groups/${ASE_GROUP_ID}`

/**
 * Navigate to ASE settings and wait for content to load.
 */
async function navigateToSettings(page: Page) {
  await navigateTo(page, ASE_SETTINGS_URL)
  await hideDevServerOverlay(page)
  await expect(
    page.getByRole('heading', { name: 'Research Group Settings' }),
  ).toBeVisible({ timeout: 30_000 })
}

test.describe('Research Group Settings Editing - Admin', () => {
  test.use({ storageState: authStatePath('admin') })

  test('admin toggles application auto-reject and sees warning alert', async ({ page }) => {
    test.setTimeout(90_000)

    await navigateToSettings(page)

    // Wait for Application Settings card to load
    const appSettingsHeading = page.getByRole('heading', { name: 'Application Settings', level: 3 })
    await expect(appSettingsHeading).toBeVisible({ timeout: 15_000 })
    await appSettingsHeading.scrollIntoViewIfNeeded()

    // Scope to the Application Settings card so the test is resilient to new switches
    const appSettingsCard = page.locator('.mantine-Card-root').filter({ hasText: 'Application Settings' })
    const autoRejectTrack = appSettingsCard.locator('.mantine-Switch-track').first()
    const autoRejectInput = appSettingsCard.locator('input[role="switch"]').first()

    await autoRejectTrack.scrollIntoViewIfNeeded()

    // Ensure switch starts in ON state (restore if needed from prior failed test)
    const isChecked = await autoRejectInput.isChecked()
    if (!isChecked) {
      await autoRejectTrack.click()
      await expect(autoRejectInput).toBeChecked({ timeout: 10_000 })
    }

    // === Verify ON state ===
    await expect(autoRejectInput).toBeChecked()
    await expect(page.getByText('Disable automatic rejection')).toBeVisible()

    // "Rejection Time Period" section visible
    const rejectionPeriodLabel = page.locator('p').filter({ hasText: /^Rejection Time Period$/ })
    await expect(rejectionPeriodLabel).toBeVisible()

    // NumberInput shows weeks
    const weeksTextbox = page.getByRole('textbox', { name: /weeks/i })
    await expect(weeksTextbox).toBeVisible()

    // Description text visible
    await expect(
      page.getByText(/Automatically reject applications after a specified time period/i).first(),
    ).toBeVisible()

    // === Toggle OFF ===
    await autoRejectTrack.click()

    // Verify switch unchecked
    await expect(autoRejectInput).not.toBeChecked({ timeout: 10_000 })

    // Verify "Enable automatic rejection" label text
    await expect(page.getByText('Enable automatic rejection')).toBeVisible()

    // Verify warning alert appears
    await expect(page.getByText(/Automatic Rejection Warning/i)).toBeVisible({ timeout: 5_000 })

    // Verify alert text mentions "9:00 AM"
    await expect(page.getByText(/9:00 AM/i)).toBeVisible()

    // Verify "Rejection Time Period" paragraph is hidden
    await expect(rejectionPeriodLabel).toBeHidden()

    // === Toggle back ON (restore) ===
    await autoRejectTrack.click()

    // Verify switch checked
    await expect(autoRejectInput).toBeChecked({ timeout: 10_000 })

    // Verify "Disable automatic rejection" label
    await expect(page.getByText('Disable automatic rejection')).toBeVisible()

    // Verify warning alert disappears
    await expect(page.getByText(/Automatic Rejection Warning/i)).toBeHidden()

    // Verify "Rejection Time Period" reappears
    await expect(rejectionPeriodLabel).toBeVisible()
  })

  test('admin changes presentation slot duration', async ({ page }) => {
    test.setTimeout(90_000)

    await navigateToSettings(page)

    // Wait for and scroll to "Presentation Settings"
    const presentationSettingsHeading = page.getByRole('heading', {
      name: 'Presentation Settings',
      level: 3,
    })
    await expect(presentationSettingsHeading).toBeVisible({ timeout: 15_000 })
    await presentationSettingsHeading.scrollIntoViewIfNeeded()

    // Verify "Presentation Slot Duration" label
    await expect(page.getByText('Presentation Slot Duration')).toBeVisible()

    // The NumberInput has a textbox with placeholder "Don't enter less than 2 minutes"
    const durationTextbox = page.getByRole('textbox', { name: /minutes/i })
    await expect(durationTextbox).toBeVisible()

    // Read current value and pick a different target so retries are idempotent.
    // If a prior run left the value at 45, we change to 35 instead and vice-versa.
    const currentValue = await durationTextbox.inputValue()
    const targetValue = currentValue.includes('45') ? '35' : '45'

    // Match the precise field in the POST body so we don't resolve on an
    // unrelated auto-save from another card on the same settings page.
    const matchDurationSave = (value: string) => (resp: import('@playwright/test').Response) => {
      if (!resp.url().includes('/research-group-settings/')) return false
      if (resp.request().method() !== 'POST') return false
      const body = resp.request().postData() ?? ''
      return body.includes(`"presentationSlotDuration":${value}`)
    }

    const savePromise = page.waitForResponse(matchDurationSave(targetValue), { timeout: 30_000 })
    await durationTextbox.fill(targetValue)
    const saveResponse = await savePromise
    expect(saveResponse.ok(), 'Save POST should return 2xx').toBe(true)

    // Confirm the controlled input reflects the new value before reloading,
    // ensuring the response handler has updated React state.
    await expect(durationTextbox).toHaveValue(`${targetValue} minutes`, { timeout: 10_000 })

    // Reload page and verify value persists
    await navigateToSettings(page)

    const presentationSettingsHeading2 = page.getByRole('heading', {
      name: 'Presentation Settings',
      level: 3,
    })
    await expect(presentationSettingsHeading2).toBeVisible({ timeout: 15_000 })
    await presentationSettingsHeading2.scrollIntoViewIfNeeded()

    const durationTextbox2 = page.getByRole('textbox', { name: /minutes/i })
    await expect(durationTextbox2).toHaveValue(`${targetValue} minutes`, { timeout: 10_000 })

    // Restore to 30
    const restorePromise = page.waitForResponse(matchDurationSave('30'), { timeout: 30_000 })
    await durationTextbox2.fill('30')
    await restorePromise
  })

  test('admin toggles proposal phase setting', async ({ page }) => {
    test.setTimeout(90_000)

    await navigateToSettings(page)

    // Wait for and scroll to "Proposal Settings"
    const proposalSettingsHeading = page.getByRole('heading', {
      name: 'Proposal Settings',
      level: 3,
    })
    await expect(proposalSettingsHeading).toBeVisible({ timeout: 15_000 })
    await proposalSettingsHeading.scrollIntoViewIfNeeded()

    // Scope to the Proposal Settings card so the test is resilient to new switches
    const proposalSettingsCard = page.locator('.mantine-Card-root').filter({ hasText: 'Proposal Settings' })
    const proposalTrack = proposalSettingsCard.locator('.mantine-Switch-track').first()
    const proposalInput = proposalSettingsCard.locator('input[role="switch"]').first()

    await proposalTrack.scrollIntoViewIfNeeded()

    // Ensure switch starts in ON state (restore if needed from prior failed test)
    const isChecked = await proposalInput.isChecked()
    if (!isChecked) {
      await proposalTrack.click()
      await expect(proposalInput).toBeChecked({ timeout: 10_000 })
    }

    // === Verify ON state ===
    await expect(proposalInput).toBeChecked()
    await expect(page.getByText('Disable Proposal Phase')).toBeVisible()

    // Verify description text
    await expect(page.getByText(/Turn off the proposal phase/i).first()).toBeVisible()

    // === Toggle OFF ===
    await proposalTrack.click()

    // Verify switch toggled
    await expect(proposalInput).not.toBeChecked({ timeout: 10_000 })

    // Verify "Enable Proposal Phase" label
    await expect(page.getByText('Enable Proposal Phase')).toBeVisible()

    // === Toggle back ON (restore) ===
    await proposalTrack.click()

    // Verify "Disable Proposal Phase" label restored
    await expect(proposalInput).toBeChecked({ timeout: 10_000 })
    await expect(page.getByText('Disable Proposal Phase')).toBeVisible()
  })
})
