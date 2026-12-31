import { test, expect } from '@playwright/test'
import { appears, authStatePath, hideDevServerOverlay, navigateTo, toast } from '../helpers'

test.describe('Research Group Management - Admin', () => {
  test.use({ storageState: authStatePath('admin') })

  test('admin can create a research group', async ({ page }) => {
    test.setTimeout(90_000)

    await navigateTo(page, '/research-groups')
    await hideDevServerOverlay(page)
    await expect(page.getByRole('heading', { name: /research groups/i })).toBeVisible({
      timeout: 15_000,
    })

    // Verify existing groups are visible
    await expect(page.getByText('Applied Software Engineering').first()).toBeVisible()
    await expect(page.getByText('Data Science and Analytics').first()).toBeVisible()

    // Guard: if the group was already created on a previous attempt, verify and return
    const alreadyCreated = await appears(page.getByText('E2E Test Group').first(), 3_000)
    if (alreadyCreated) {
      await expect(page.getByText('E2E Test Group').first()).toBeVisible()
      return
    }

    await page.getByRole('button', { name: /create research group/i }).click()

    const modal = page.getByRole('dialog', { name: 'Create research group' })
    await expect(modal).toBeVisible({ timeout: 5_000 })

    // Fill in the form fields
    await modal.getByRole('textbox', { name: 'Name' }).fill('E2E Test Group')
    await modal.getByRole('textbox', { name: 'Abbreviation' }).fill('E2E')

    // Choose the head. The search starts 300 ms after the last key and asks Keycloak, which may be
    // slow under parallel load: type again if no options appear.
    //
    // Use the dedicated `e2e_grouphead` user (not a shared user like `admin`) as the
    // head. The group head cannot be removed (server blocks it) and groups cannot be
    // deleted, so whoever is chosen stays assigned to this group for the rest of the
    // run. Picking `admin` here would scope the admin's user-search (`/v2/users` is
    // research-group-scoped) and break the order-independent admin tests in
    // account-deletion.spec.ts, which require the admin to remain group-less.
    const groupHeadInput = modal.getByRole('combobox', { name: 'Group head' })
    const option = page.getByRole('option').first()
    let optionFound = false
    for (let attempt = 0; attempt < 3 && !optionFound; attempt++) {
      await groupHeadInput.click()
      if (attempt > 0) {
        // Clear previous text before retrying
        const modifier = process.platform === 'darwin' ? 'Meta' : 'Control'
        await page.keyboard.press(`${modifier}+a`)
      }
      await groupHeadInput.pressSequentially('e2e_grouphead', { delay: 50 })
      optionFound = await appears(option, 15_000)
    }
    await expect(option).toBeVisible({ timeout: 5_000 })
    await option.click()

    // Submit the form
    await modal.getByRole('button', { name: /create research group/i }).click()

    await expect(toast(page, 'Research group created.')).toBeVisible({ timeout: 10_000 })

    // Verify modal closes
    await expect(modal).toBeHidden({ timeout: 5_000 })

    // Verify the new group appears in the list
    const group = page.getByRole('listitem', { name: 'E2E Test Group' })
    await expect(group).toBeVisible({ timeout: 10_000 })
    await expect(group.getByText(/^E2E · /)).toBeVisible()
  })
})

test.describe('Research Group Management - Members', () => {
  test.use({ storageState: authStatePath('admin') })

  test('admin sees the members with their roles and actions', async ({ page }) => {
    await navigateTo(page, '/research-groups/00000000-0000-4000-a000-000000000001?setting=members')
    await hideDevServerOverlay(page)

    const members = page.getByRole('region', { name: 'Members', exact: true })
    const examiner = members.getByRole('row', { name: /Examiner User/ })
    const supervisor = members.getByRole('row', { name: /Supervisor User/ }).first()
    await expect(examiner).toBeVisible({ timeout: 30_000 })
    await expect(supervisor.getByRole('combobox', { name: /^Role of/ })).toHaveText('Supervisor')

    // The head has no actions, and the reason is written next to the name
    const head = members.getByRole('row').filter({ hasText: 'The head cannot be removed' })
    await expect(head).toHaveCount(1)
    await expect(head.getByRole('button', { name: /^More actions/ })).toHaveCount(0)

    await members.getByRole('searchbox', { name: 'Search members' }).fill('Examiner User')
    await expect(examiner).toBeVisible()
    await expect(supervisor).toBeHidden()

    await members.getByRole('button', { name: 'Add member' }).click()
    const dialog = page.getByRole('dialog', { name: /^Add member to/ })
    await dialog.getByRole('button', { name: 'Add member' }).click()
    await expect(dialog.getByText('Choose a person.')).toBeVisible()
  })

  test('removing a member has to be confirmed', async ({ page }) => {
    await navigateTo(page, '/research-groups/00000000-0000-4000-a000-000000000001?setting=members')
    await hideDevServerOverlay(page)

    const supervisor = page.getByRole('row', { name: /Supervisor User/ }).first()
    await supervisor.getByRole('button', { name: /^More actions/ }).click({ timeout: 30_000 })
    await expect(page.getByRole('menuitem', { name: /group admin/ })).toBeVisible()
    await page.getByRole('menuitem', { name: 'Remove from group' }).click()

    const question = page.getByRole('alertdialog', { name: 'Remove member' })
    await expect(question.getByText(/stay assigned to Supervisor User/)).toBeVisible()
    await expect(question.getByRole('list', { name: 'Open theses' })).toBeVisible()
    // Supervisors can take over the supervision, but only examiners the examination
    await question.getByRole('combobox', { name: 'New supervisor' }).click()
    await expect(page.getByRole('option', { name: /Supervisor2 User/ })).toBeVisible()
    await page.keyboard.press('Escape')
    await question.getByRole('button', { name: 'Close' }).click()
    await expect(question).toBeHidden()
    await expect(supervisor).toBeVisible()
  })
})
