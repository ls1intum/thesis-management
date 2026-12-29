import { test, expect, Page, Response } from '@playwright/test'
import {
  authStatePath,
  hideDevServerOverlay,
  navigateTo,
  saveBar,
  saveChanges,
  toast,
} from '../helpers'

const ASE_GROUP_ID = '00000000-0000-4000-a000-000000000001'
const ASE_SETTINGS_URL = `/research-groups/${ASE_GROUP_ID}`

/** Opens the settings of the ASE group and returns the section of one setting. */
async function openSetting(page: Page, title: string) {
  await navigateTo(page, ASE_SETTINGS_URL)
  await hideDevServerOverlay(page)
  const section = page.getByRole('region', { name: title, exact: true })
  await expect(section).toBeVisible({ timeout: 30_000 })
  return section
}

test.describe('Research Group Settings Editing - Admin', () => {
  test.use({ storageState: authStatePath('admin') })

  test('admin toggles the automatic rejection and sees a warning', async ({ page }) => {
    test.setTimeout(90_000)

    const section = await openSetting(page, 'Automatic rejection')
    const toggle = section.getByRole('switch', { name: 'Reject old applications automatically' })
    const period = section.getByRole('textbox', { name: 'Rejection period in weeks' })
    const warning = section.getByText(/every day at 9:00/)

    // A previous run may have stopped half-way
    if (!(await toggle.isChecked())) {
      await toggle.click()
      await saveChanges(page)
    }
    await expect(period).toBeVisible()
    await expect(warning).toBeHidden()

    await toggle.click()
    await expect(period).toBeHidden()
    await saveChanges(page)
    await expect(warning).toBeVisible()
    await expect(toggle).not.toBeChecked()

    // Restore. The warning can be read until the setting is saved.
    await toggle.click()
    await expect(period).toBeVisible()
    await expect(warning).toBeVisible()
    await saveChanges(page)
    await expect(toggle).toBeChecked()
    await expect(warning).toBeHidden()

    // Too short periods are refused before anything is sent
    const weeks = await period.inputValue()
    await period.fill('1')
    await saveBar(page).getByRole('button', { name: 'Save changes' }).click()
    await expect(section.getByText('Enter a whole number, at least 2.')).toBeVisible()
    await period.fill(weeks)
    await expect(saveBar(page)).toBeHidden()
  })

  test('admin changes the length of presentations', async ({ page }) => {
    test.setTimeout(90_000)

    // Match the precise field in the POST body, because other settings are saved at the same address
    const isDurationSave = (value: string) => (resp: Response) =>
      resp.url().includes('/research-group-settings/') &&
      resp.request().method() === 'POST' &&
      (resp.request().postData() ?? '').includes(`"presentationSlotDuration":${value}`)

    const durationField = async () =>
      (await openSetting(page, 'Presentations')).getByRole('textbox', {
        name: 'Usual length of a presentation in minutes',
      })

    // Pick a value that differs from the current one, so that a retry also changes something
    let duration = await durationField()
    const target = (await duration.inputValue()) === '45' ? '35' : '45'

    const savePromise = page.waitForResponse(isDurationSave(target), { timeout: 30_000 })
    await duration.fill(target)
    await saveChanges(page)
    expect((await savePromise).ok(), 'Save POST should return 2xx').toBe(true)
    await expect(toast(page, 'Length of presentations saved.')).toBeVisible()

    // The value is still there after a reload
    duration = await durationField()
    await expect(duration).toHaveValue(target, { timeout: 10_000 })

    // Restore to 30
    const restorePromise = page.waitForResponse(isDurationSave('30'), { timeout: 30_000 })
    await duration.fill('30')
    await saveChanges(page)
    await restorePromise
  })

  test('admin toggles the proposal phase', async ({ page }) => {
    test.setTimeout(90_000)

    const isPhaseSave = (resp: Response) =>
      resp.url().includes('/research-group-settings/') &&
      resp.request().method() === 'POST' &&
      (resp.request().postData() ?? '').includes('proposalPhaseActive')

    const section = await openSetting(page, 'Proposal phase')
    const toggle = section.getByRole('switch', { name: 'Theses start with a proposal' })
    await expect(
      section.getByText(/only affects theses that are created or accepted/),
    ).toBeVisible()

    const setProposalPhase = async (active: boolean) => {
      const savePromise = page.waitForResponse(isPhaseSave, { timeout: 30_000 })
      await toggle.click()
      await saveChanges(page)
      expect((await savePromise).ok()).toBe(true)
      await expect(toggle).toBeChecked({ checked: active })
    }

    // A previous run may have stopped half-way
    if (!(await toggle.isChecked())) {
      await setProposalPhase(true)
    }

    await setProposalPhase(false)
    await setProposalPhase(true)
  })
})
