import { test, expect, type Locator, type Page } from '@playwright/test'
import {
  appears,
  authStatePath,
  confirm,
  fillRichTextEditor,
  navigateToDetail,
  toast,
} from '../helpers'

const THESIS_URL = '/theses/00000000-0000-4000-d000-000000000018?phase=presentation'
const THESIS_TITLE = 'E2E Gap9: Presentation Management Test Thesis'
const ORIGINAL_LOCATION = 'Room 01.07.023, Boltzmannstr. 3'
const UPDATED_LOCATION = 'Room 02.09.001, Updated Location'

/** Opens the presentations of the thesis and returns the list of them. */
async function openPresentations(page: Page) {
  await navigateToDetail(page, THESIS_URL, page.getByRole('heading', { name: THESIS_TITLE }))
  const section = page.getByRole('region', { name: 'Presentations', exact: true })
  await expect(section).toBeVisible({ timeout: 15_000 })
  return section
}

const presentationAt = (section: Locator, location: string) =>
  section.getByRole('listitem').filter({ hasText: location })

async function chooseAction(page: Page, item: Locator, action: string | RegExp) {
  await item.getByRole('button', { name: /^More actions/ }).click()
  await page.getByRole('menuitem', { name: action }).click()
}

async function changeLocation(page: Page, item: Locator, location: string) {
  await chooseAction(page, item, 'Edit presentation')
  const dialog = page.getByRole('dialog', { name: 'Edit presentation' })
  await expect(dialog).toBeVisible()
  await dialog.getByLabel('Location').fill(location)
  await dialog.getByRole('button', { name: 'Save changes' }).click()
  await expect(dialog).toBeHidden({ timeout: 15_000 })
}

test.describe('Presentation Management - Edit', () => {
  test.use({ storageState: authStatePath('supervisor') })

  test('supervisor can edit a presentation', async ({ page }) => {
    test.setTimeout(90_000)

    const section = await openPresentations(page)
    const original = presentationAt(section, ORIGINAL_LOCATION)
    const updated = presentationAt(section, UPDATED_LOCATION)

    await expect(original).toBeVisible({ timeout: 10_000 })
    await expect(original.getByText('Scheduled', { exact: true })).toBeVisible()

    await changeLocation(page, original, UPDATED_LOCATION)
    try {
      await expect(toast(page, 'Presentation updated')).toBeVisible({ timeout: 10_000 })
      await expect(updated).toBeVisible({ timeout: 10_000 })
    } finally {
      await changeLocation(page, updated, ORIGINAL_LOCATION)
      await expect(original).toBeVisible({ timeout: 10_000 })
    }
  })
})

test.describe('Presentation Management - Delete', () => {
  test.use({ storageState: authStatePath('supervisor') })

  test('supervisor can delete a presentation', async ({ page }) => {
    test.setTimeout(90_000)

    const section = await openPresentations(page)
    const item = presentationAt(section, 'Room 00.08.038')

    // A previous attempt may have deleted it already
    if (test.info().retry > 0 && !(await appears(item, 5_000))) {
      return
    }

    await chooseAction(page, item, 'Delete presentation')
    await expect(page.getByRole('alertdialog')).toContainText('This cannot be undone.')
    await confirm(page, 'Delete presentation')

    await expect(toast(page, 'Presentation deleted')).toBeVisible({ timeout: 10_000 })
    await expect(item).toBeHidden({ timeout: 10_000 })
  })
})

test.describe('Presentation Management - Notes', () => {
  test.use({ storageState: authStatePath('student5') })

  test('student can add presentation note', async ({ page }) => {
    test.setTimeout(90_000)

    const section = await openPresentations(page)
    // The edit test may change the location for a moment, but not the room of the other presentation
    const item = section
      .getByRole('listitem')
      .filter({ hasText: /Room 01\.07\.023|Room 02\.09\.001/ })
    await expect(item).toBeVisible({ timeout: 10_000 })

    // A previous attempt may have saved the note already
    await chooseAction(page, item, /^(Add|Edit) note$/)
    const dialog = page.getByRole('dialog', { name: 'Presentation note' })
    await expect(dialog).toBeVisible()
    await fillRichTextEditor(
      page,
      'Presentation note',
      'E2E test presentation note: key discussion points',
      dialog,
    )
    await dialog.getByRole('button', { name: 'Save note' }).click()

    await expect(toast(page, 'Presentation note saved')).toBeVisible({ timeout: 10_000 })
    await expect(dialog).toBeHidden()

    await item.getByRole('button', { name: 'Presentation note', exact: true }).click()
    await expect(item.getByText('key discussion points')).toBeVisible()
  })
})
