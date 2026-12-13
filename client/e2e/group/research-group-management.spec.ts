import { test, expect } from '@playwright/test'
import { authStatePath, hideDevServerOverlay, navigateTo } from '../helpers'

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
    const alreadyCreated = await page
      .getByText('E2E Test Group')
      .first()
      .isVisible({ timeout: 3_000 })
      .catch(() => false)
    if (alreadyCreated) {
      await expect(page.getByText('E2E Test Group').first()).toBeVisible()
      return
    }

    // Click the "Create Research Group" button
    await page.getByRole('button', { name: /create research group/i }).click()

    // Verify modal appears
    const modal = page.locator('.mantine-Modal-content')
    await expect(modal).toBeVisible({ timeout: 5_000 })

    // Fill in the form fields
    await modal.getByRole('textbox', { name: 'Name' }).fill('E2E Test Group')
    await modal.getByRole('textbox', { name: 'Abbreviation' }).fill('E2E')

    // Select a Group Head — uses KeycloakUserAutocomplete with 300ms debounce + API call.
    // Retry typing if no options appear (Keycloak may be slow under parallel load).
    //
    // Use the dedicated `e2e_grouphead` user (not a shared user like `admin`) as the
    // head. The group head cannot be removed (server blocks it) and groups cannot be
    // deleted, so whoever is chosen stays assigned to this group for the rest of the
    // run. Picking `admin` here would scope the admin's user-search (`/v2/users` is
    // research-group-scoped) and break the order-independent admin tests in
    // account-deletion.spec.ts, which require the admin to remain group-less.
    const groupHeadInput = modal.getByRole('combobox', { name: 'Group Head' })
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
      optionFound = await option.isVisible({ timeout: 15_000 }).catch(() => false)
    }
    await expect(option).toBeVisible({ timeout: 5_000 })
    await option.click()

    // Submit the form
    await modal.getByRole('button', { name: /create research group/i }).click()

    // Verify success notification with exact text
    await expect(page.getByText('Research group created.')).toBeVisible({ timeout: 10_000 })

    // Verify modal closes
    await expect(modal).toBeHidden({ timeout: 5_000 })

    // Verify the new group appears in the list
    await expect(page.getByText('E2E Test Group').first()).toBeVisible({ timeout: 10_000 })
    await expect(page.getByText('E2E').first()).toBeVisible()
  })
})

test.describe('Research Group Management - Admin Settings', () => {
  test.use({ storageState: authStatePath('admin') })

  const aseSettingsUrl = '/research-groups/00000000-0000-4000-a000-000000000001'

  test('admin can view and edit group settings', async ({ page }) => {
    await navigateTo(page, aseSettingsUrl)
    await hideDevServerOverlay(page)

    // Verify page heading
    await expect(page.getByRole('heading', { name: /research group settings/i })).toBeVisible({
      timeout: 15_000,
    })

    // Verify General tab is active by default
    const generalTab = page.getByRole('tab', { name: 'General' })
    await expect(generalTab).toBeVisible()
    await expect(generalTab).toHaveAttribute('aria-selected', 'true')

    // Verify all three tabs exist
    await expect(page.getByRole('tab', { name: 'Members' })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Email Settings' })).toBeVisible()

    // Verify Group Information card
    await expect(page.getByRole('heading', { name: 'Group Information', level: 3 })).toBeVisible()
    await expect(page.getByRole('textbox', { name: 'Name', exact: true })).toHaveValue(
      'Applied Software Engineering',
    )

    // Verify settings cards are visible
    await expect(page.getByRole('heading', { name: 'Application Settings', level: 3 })).toBeVisible(
      { timeout: 10_000 },
    )
    await expect(page.getByRole('heading', { name: 'Proposal Settings', level: 3 })).toBeVisible()
    await expect(
      page.getByRole('heading', { name: 'Presentation Settings', level: 3 }),
    ).toBeVisible()

    // Verify switch controls are present in settings cards
    await expect(page.getByRole('switch').first()).toBeVisible()
  })

  test('admin can view group members', async ({ page }) => {
    await navigateTo(page, aseSettingsUrl)
    await hideDevServerOverlay(page)
    await expect(page.getByRole('heading', { name: /research group settings/i })).toBeVisible({
      timeout: 15_000,
    })

    // Click the Members tab
    await page.getByRole('tab', { name: 'Members' }).click()

    // Verify the Group Members card heading
    await expect(page.getByRole('heading', { name: 'Group Members', level: 3 })).toBeVisible({
      timeout: 10_000,
    })

    // Verify member list loads with expected seeded members
    const membersTable = page.locator('table')
    await expect(membersTable.getByText('Supervisor User', { exact: true })).toBeVisible({
      timeout: 10_000,
    })
    await expect(membersTable.getByText('Examiner User', { exact: true })).toBeVisible()

    // Verify "Add Member" button is visible
    await expect(page.getByRole('button', { name: /add member/i })).toBeVisible()

    // Verify the search input for filtering members
    await expect(page.getByPlaceholder(/search research group member/i)).toBeVisible()
  })
})
