import { test, expect } from '@playwright/test'
import { appears, authStatePath, navigateTo } from '../helpers'

const draftTopicTitle = 'E2E Gap4: Closable Draft Topic'

test.describe.serial('Topic 7 - Edit then Close', () => {
  test.use({ storageState: authStatePath('examiner') })
  const openTopicTitlePattern = /E2E Gap4: (Editable|Edited) Open Topic/

  test('examiner can edit an open topic', async ({ page }) => {
    test.setTimeout(60_000)

    await navigateTo(page, '/topics')
    await expect(page.getByRole('heading', { name: 'Manage topics', exact: true })).toBeVisible({
      timeout: 30_000,
    })

    // Verify the topic row exists with expected data before editing
    const row = page.locator('tr').filter({ hasText: openTopicTitlePattern }).first()
    await expect(row).toBeVisible({ timeout: 10_000 })

    await row.getByRole('button', { name: /^Edit / }).click()

    // Verify modal opens with correct title
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible({ timeout: 10_000 })
    await expect(dialog.getByRole('heading', { name: 'Edit topic', exact: true })).toBeVisible()

    // Verify the title field is pre-filled with the current topic title
    const titleInput = dialog.getByRole('textbox', { name: 'Title' })
    await expect(titleInput).toBeVisible({ timeout: 10_000 })
    await expect(titleInput).toHaveValue(openTopicTitlePattern)

    // Verify other required fields are present in the modal
    await expect(dialog.getByRole('combobox', { name: 'Thesis types' })).toBeVisible()
    await expect(dialog.getByRole('textbox', { name: 'Problem statement' })).toBeVisible()

    // Change the title
    await titleInput.clear()
    await titleInput.fill('E2E Gap4: Edited Open Topic')

    await dialog.getByRole('button', { name: 'Save changes' }).click()

    // Verify modal closes
    await expect(dialog).not.toBeVisible({ timeout: 15_000 })

    // Verify the updated title now appears in the table
    await expect(page.locator('tr').filter({ hasText: 'E2E Gap4: Edited Open Topic' })).toBeVisible(
      {
        timeout: 10_000,
      },
    )

    // Verify the old title is no longer visible
    await expect(page.getByText('E2E Gap4: Editable Open Topic')).toBeHidden()
  })

  test('examiner can close an open topic', async ({ page }) => {
    test.setTimeout(60_000)

    await navigateTo(page, '/topics')
    await expect(page.getByRole('heading', { name: 'Manage topics', exact: true })).toBeVisible({
      timeout: 30_000,
    })

    const openTab = page.getByRole('button', { name: 'Open', exact: true })
    const closedTab = page.getByRole('button', { name: 'Closed', exact: true })

    await openTab.click()

    // Find the row with the current title. Retries may re-enter after the edit already succeeded.
    const row = page.locator('tr').filter({ hasText: openTopicTitlePattern }).first()
    const rowVisible = await appears(row)

    if (!rowVisible) {
      await closedTab.click()
      await expect(
        page.locator('tr').filter({ hasText: openTopicTitlePattern }).first(),
      ).toBeVisible({
        timeout: 10_000,
      })
      return
    }

    await expect(row).toBeVisible({ timeout: 10_000 })

    await row.getByRole('button', { name: /^More actions for / }).click()
    await page.getByRole('menuitem', { name: 'Close topic' }).click()

    // Verify modal opens with correct title for non-draft topics
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible({ timeout: 10_000 })
    await expect(dialog.getByRole('heading', { name: 'Close topic', exact: true })).toBeVisible()

    // Verify confirmation text for non-draft topic (mentions rejecting applications)
    await expect(dialog.getByText(/all open applications for this topic are rejected/i)).toBeVisible()

    // Verify Reason select is present (only for non-draft topics)
    const reasonInput = dialog.getByRole('combobox', { name: 'Reason' })
    await expect(reasonInput).toBeVisible()

    await reasonInput.click()
    await page.getByRole('option', { name: 'Topic is outdated' }).click()
    await expect(reasonInput).toHaveText('Topic is outdated')

    // Verify "Notify Students" checkbox is present and check it
    const notifyCheckbox = dialog.getByRole('checkbox', { name: /Notify Students/i })
    await expect(notifyCheckbox).toBeVisible()
    if (!(await notifyCheckbox.isChecked())) {
      await notifyCheckbox.check()
    }
    await expect(notifyCheckbox).toBeChecked()

    // Click "Close Topic" button in the modal
    await dialog.getByRole('button', { name: 'Close Topic' }).click()

    await expect(dialog).toBeHidden({ timeout: 15_000 })
    await expect(row).toBeHidden({ timeout: 10_000 })

    await closedTab.click()
    const closedRow = page.locator('tr').filter({ hasText: openTopicTitlePattern }).first()
    await expect(closedRow).toBeVisible({ timeout: 10_000 })
    await expect(closedRow.getByRole('button')).toHaveCount(0, { timeout: 10_000 })
  })
})

test.describe('Topic 8 - Close Draft', () => {
  test.use({ storageState: authStatePath('examiner') })

  test('examiner can close a draft topic', async ({ page }) => {
    test.setTimeout(60_000)

    await navigateTo(page, '/topics')
    await expect(page.getByRole('heading', { name: 'Manage topics', exact: true })).toBeVisible({
      timeout: 30_000,
    })

    const draftTab = page.getByRole('button', { name: 'Draft', exact: true })
    const closedTab = page.getByRole('button', { name: 'Closed', exact: true })

    await draftTab.click()

    // Find the draft topic row
    const row = page.locator('tr').filter({ hasText: draftTopicTitle }).first()
    const rowVisible = await appears(row)

    if (!rowVisible) {
      await closedTab.click()
      await expect(page.locator('tr').filter({ hasText: draftTopicTitle }).first()).toBeVisible({
        timeout: 10_000,
      })
      return
    }

    await expect(row).toBeVisible({ timeout: 10_000 })

    await row.getByRole('button', { name: /^More actions for / }).click()
    await page.getByRole('menuitem', { name: 'Close draft' }).click()

    // Verify modal opens with "Close Draft" title (not "Close Topic")
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible({ timeout: 10_000 })
    await expect(dialog.getByRole('heading', { name: 'Close draft', exact: true })).toBeVisible()

    // Verify draft-specific confirmation text
    await expect(dialog.getByText('The draft moves to the closed topics.')).toBeVisible()

    // Verify that Reason select is NOT present for drafts
    await expect(dialog.getByRole('combobox', { name: 'Reason' })).toBeHidden()

    // Verify that "Notify Students" checkbox is NOT present for drafts
    await expect(dialog.getByRole('checkbox', { name: /Notify Students/i })).toBeHidden()

    // Click "Close Draft" button in the modal
    await dialog.getByRole('button', { name: 'Close Draft' }).click()

    await expect(dialog).toBeHidden({ timeout: 15_000 })
    await expect(row).toBeHidden({ timeout: 10_000 })

    await closedTab.click()
    const closedRow = page.locator('tr').filter({ hasText: draftTopicTitle }).first()
    await expect(closedRow).toBeVisible({ timeout: 10_000 })
    await expect(closedRow.getByRole('button')).toHaveCount(0, { timeout: 10_000 })
  })
})
