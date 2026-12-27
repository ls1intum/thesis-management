import { test, expect, Page } from '@playwright/test'
import { authStatePath, hideDevServerOverlay, navigateTo, toast } from '../helpers'

// The DSA group: the application e2e specs check the emails of ASE staff, which the digest would hold back.
const DSA_GROUP_ID = '00000000-0000-4000-a000-000000000002'
const DSA_EMAIL_SETTINGS_URL = `/research-groups/${DSA_GROUP_ID}?setting=email-templates`

async function openEmailSettings(page: Page) {
  await navigateTo(page, DSA_EMAIL_SETTINGS_URL)
  await hideDevServerOverlay(page)
  const settings = page.getByRole('region', { name: 'Email settings', exact: true })
  await expect(settings).toBeVisible({ timeout: 30_000 })
  return {
    settings,
    digest: settings.getByRole('checkbox', { name: 'Send application digest' }),
    interval: settings.getByRole('radio', { name: 'Every Monday' }),
    saveButton: settings.getByRole('button', { name: 'Save email settings' }),
  }
}

async function saveEmailSettings(page: Page, saveButton: ReturnType<Page['getByRole']>) {
  await saveButton.click()
  await expect(toast(page, 'Email settings saved.')).toBeVisible({ timeout: 10_000 })
  // Nothing is left to save
  await expect(saveButton).toBeDisabled()
}

test.describe('Application digest setting - Admin', () => {
  test.use({ storageState: authStatePath('admin') })

  test('admin turns on a weekly application digest and off again', async ({ page }) => {
    test.setTimeout(90_000)

    let { settings, digest, interval, saveButton } = await openEmailSettings(page)

    // Restore the default if a previous run stopped half-way.
    if (await digest.isChecked()) {
      await digest.uncheck()
      await saveEmailSettings(page, saveButton)
    }
    await expect(digest).not.toBeChecked()
    await expect(interval).toBeHidden()
    await expect(settings.getByText(/instead of an email per application/)).toBeVisible()

    // The digest template is listed, but not used while the digest is off.
    const digestTemplate = page.getByRole('listitem').filter({
      has: page.getByRole('heading', { name: 'Thesis Application Digest', exact: true }),
    })
    await expect(digestTemplate.getByText('Disabled', { exact: true })).toBeVisible()

    // Turn it on with a weekly interval.
    await digest.check()
    await interval.check()
    await saveEmailSettings(page, saveButton)
    await expect(digestTemplate.getByText('Disabled', { exact: true })).toBeHidden()

    // The setting is stored.
    ;({ digest, interval, saveButton } = await openEmailSettings(page))
    await expect(digest).toBeChecked({ timeout: 10_000 })
    await expect(interval).toBeChecked()

    // Turn it off again.
    await digest.uncheck()
    await expect(interval).toBeHidden()
    await saveEmailSettings(page, saveButton)

    ;({ digest } = await openEmailSettings(page))
    await expect(digest).not.toBeChecked({ timeout: 10_000 })
  })
})
