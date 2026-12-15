import { test, expect, Page } from '@playwright/test'
import { authStatePath, hideDevServerOverlay, navigateTo } from '../helpers'

// The DSA group: the application e2e specs check the emails of ASE staff, which the digest would hold back.
const DSA_GROUP_ID = '00000000-0000-4000-a000-000000000002'
const DSA_EMAIL_SETTINGS_URL = `/research-groups/${DSA_GROUP_ID}?setting=email-templates`

async function openEmailSettings(page: Page) {
  await navigateTo(page, DSA_EMAIL_SETTINGS_URL)
  await hideDevServerOverlay(page)
  const heading = page.getByRole('heading', { name: 'Email Settings', level: 3, exact: true })
  await expect(heading).toBeVisible({ timeout: 30_000 })
  const card = page.locator('.mantine-Card-root').filter({ has: heading })
  return {
    card,
    digestSwitch: card.getByRole('switch', { name: 'Send application digest' }),
    saveButton: card.getByRole('button', { name: 'Save' }),
  }
}

async function saveEmailSettings(page: Page, saveButton: ReturnType<Page['getByRole']>) {
  await saveButton.click()
  await expect(page.getByText('Email settings updated successfully.').first()).toBeVisible({
    timeout: 10_000,
  })
}

test.describe('Application digest setting - Admin', () => {
  test.use({ storageState: authStatePath('admin') })

  test('admin turns on a weekly application digest and off again', async ({ page }) => {
    test.setTimeout(90_000)

    let { card, digestSwitch, saveButton } = await openEmailSettings(page)

    // Restore the default if a previous run stopped half-way.
    if (await digestSwitch.isChecked()) {
      await digestSwitch.click({ force: true })
      await saveEmailSettings(page, saveButton)
    }
    await expect(digestSwitch).not.toBeChecked()
    await expect(card.getByText('Digest interval')).toBeHidden()

    // The info icon explains the setting on hover.
    const info = card.getByRole('button', { name: 'Information about the application digest' })
    await info.hover()
    await expect(
      page.getByText(/Send one summary of all new applications per day or week/),
    ).toBeVisible()

    // The digest template is listed, but not used while the digest is off.
    const digestTemplateHeading = page.getByRole('heading', {
      name: 'Thesis Application Digest',
      level: 6,
    })
    await digestTemplateHeading.scrollIntoViewIfNeeded()
    const disabledDigestTemplate = page
      .locator('[style*="opacity"]')
      .filter({ has: digestTemplateHeading })
    await expect(disabledDigestTemplate.locator('.mantine-Badge-label')).toHaveText('Disabled')

    // Turn it on with a weekly interval.
    await digestSwitch.click({ force: true })
    await expect(card.getByText('Digest interval')).toBeVisible()
    await card.getByText('Weekly', { exact: true }).click()
    await saveEmailSettings(page, saveButton)
    await expect(disabledDigestTemplate).toBeHidden()

    // The setting is stored.
    ;({ card, digestSwitch, saveButton } = await openEmailSettings(page))
    await expect(digestSwitch).toBeChecked({ timeout: 10_000 })
    await expect(card.getByRole('radio', { name: 'Weekly' })).toBeChecked()

    // Turn it off again.
    await digestSwitch.click({ force: true })
    await expect(card.getByText('Digest interval')).toBeHidden()
    await saveEmailSettings(page, saveButton)

    ;({ digestSwitch } = await openEmailSettings(page))
    await expect(digestSwitch).not.toBeChecked({ timeout: 10_000 })
  })
})
