import { test, expect } from '@playwright/test'
import type { Page } from '@playwright/test'
import { authStatePath, hideDevServerOverlay, navigateTo, saveBar } from '../helpers'

// Nothing is saved here. Other specs change these theses, groups and users.
const GROUP_URL = '/research-groups/00000000-0000-4000-a000-000000000001'

const FORMS = [
  {
    name: 'configuration of a thesis',
    role: 'supervisor',
    url: '/theses/00000000-0000-4000-d000-000000000001/configuration',
    field: 'Title',
  },
  { name: 'profile', role: 'student', url: '/settings', field: 'Semester in this program' },
  { name: 'research group', role: 'admin', url: GROUP_URL, field: 'Name' },
  {
    name: 'email settings of a group',
    role: 'admin',
    url: `${GROUP_URL}?setting=email-templates`,
    field: 'Email signature',
  },
  {
    name: 'email template',
    role: 'admin',
    url: `${GROUP_URL}/email-templates/APPLICATION_ACCEPTED/edit`,
    field: 'Subject',
  },
] as const

/** Names of the fields and buttons that the bar covers although they have the focus. */
const findCoveredControls = (page: Page) =>
  page.evaluate(async () => {
    const bar = document.querySelector('[aria-label="Unsaved changes"]')
    const controls = document.querySelectorAll<HTMLElement>(
      'main :is(input, textarea, button, a[href], [contenteditable="true"])',
    )
    const covered: string[] = []
    for (const control of controls) {
      const isUsable = control.checkVisibility() && !control.matches(':disabled')
      if (!bar || !isUsable || bar.contains(control)) {
        continue
      }
      control.focus()
      await new Promise(requestAnimationFrame)
      const box = control.getBoundingClientRect()
      // Of a long text, the first line has to be visible
      const bottom = Math.min(box.bottom, box.top + 40)
      if (box.height > 0 && bottom > bar.getBoundingClientRect().top) {
        covered.push(control.getAttribute('aria-label') ?? control.id ?? control.textContent ?? '')
      }
    }
    return covered
  })

for (const { name, role, url, field } of FORMS) {
  for (const viewport of [
    { width: 1280, height: 720 },
    { width: 390, height: 700 },
  ]) {
    test.describe(`Unsaved changes: ${name}, ${viewport.width} px`, () => {
      test.use({ storageState: authStatePath(role), viewport })

      test('keep the user on the page, and the bar covers nothing', async ({ page }) => {
        const leave = () =>
          page.getByRole('banner').getByRole('link', { name: 'Thesis Management' }).click()

        await navigateTo(page, url)
        await hideDevServerOverlay(page)

        const input = page.getByRole('textbox', { name: field, exact: true })
        await expect(input).toBeVisible({ timeout: 30_000 })
        await page.waitForLoadState('networkidle')
        await expect(saveBar(page)).toBeHidden()

        const before = await input.inputValue()
        const changed = field === 'Semester in this program' ? '19' : `${before} changed`
        await input.fill(changed)
        await expect(saveBar(page)).toContainText('You have unsaved changes.')
        expect(await findCoveredControls(page)).toEqual([])

        await leave()
        await expect(saveBar(page)).toContainText('Save or discard your changes first.')
        await expect(page).toHaveURL(url)
        await expect(input).toHaveValue(changed)

        await saveBar(page).getByRole('button', { name: 'Discard' }).click()
        await expect(input).toHaveValue(before)
        await expect(saveBar(page)).toBeHidden()

        await leave()
        await expect(page).toHaveURL('/dashboard')
      })
    })
  }
}

test.describe('Unsaved changes: back button of the browser', () => {
  test.use({ storageState: authStatePath('supervisor') })

  test('does not leave the page either', async ({ page }) => {
    await navigateTo(page, '/theses/00000000-0000-4000-d000-000000000001')
    await page.getByRole('link', { name: 'Configuration' }).click({ timeout: 30_000 })
    const title = page.getByRole('textbox', { name: 'Title' })
    await title.fill('Not saved')

    await page.goBack()
    await expect(saveBar(page)).toContainText('Save or discard your changes first.')
    await expect(page).toHaveURL(/\/configuration$/)
    await expect(title).toHaveValue('Not saved')

    await saveBar(page).getByRole('button', { name: 'Discard' }).click()
    await page.goBack()
    await expect(page).toHaveURL(/000000000001$/)
  })
})

test.describe('Unsaved changes: Enter key', () => {
  test.use({ storageState: authStatePath('supervisor') })

  test('saves them, like the button of the bar', async ({ page }) => {
    const thesis = '/theses/00000000-0000-4000-d000-000000000016'
    let requests = 0
    await page.route(`**/api/v2${thesis}*`, async (route) => {
      if (route.request().method() !== 'PUT') {
        await route.continue()
        return
      }
      // Other specs use this thesis, so it stays as it is
      requests++
      await route.fulfill({ status: 500, json: {} })
    })
    await navigateTo(page, `${thesis}/configuration`)
    const title = page.getByRole('textbox', { name: 'Title' })
    await title.fill('Saved with the Enter key', { timeout: 30_000 })
    await expect(saveBar(page)).toBeVisible()

    await title.press('Enter')
    await expect.poll(() => requests).toBe(1)
    await expect(title).toHaveValue('Saved with the Enter key')
  })
})

test.describe('Unsaved changes in a dialog', () => {
  test.use({ storageState: authStatePath('supervisor') })

  test('keep it open until they are discarded', async ({ page }) => {
    await navigateTo(page, '/theses')
    await page.getByRole('link', { name: 'Manage topics' }).click({ timeout: 30_000 })
    await page
      .getByRole('button', { name: 'Edit Automated Code Review' })
      .click({ timeout: 30_000 })
    const dialog = page.getByRole('dialog', { name: 'Edit topic' })
    const status = dialog.getByRole('status')
    await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeVisible()
    await dialog.getByRole('textbox', { name: 'Title' }).fill('Not saved')
    await expect(status).toHaveText('You have unsaved changes.')

    for (const close of [
      () => page.keyboard.press('Escape'),
      () => dialog.getByRole('button', { name: 'Close' }).click(),
      () => page.goBack(),
    ]) {
      await close()
      await expect(status).toHaveText('Save or discard your changes first.')
      await expect(dialog.getByRole('textbox', { name: 'Title' })).toHaveValue('Not saved')
      // The next attempt is noticed on its own
      await expect(status).toHaveText('You have unsaved changes.')
    }

    await dialog.getByRole('button', { name: 'Discard' }).click()
    await expect(dialog).toBeHidden()
    await page.goBack()
    await expect(page).toHaveURL('/theses')
  })
})
