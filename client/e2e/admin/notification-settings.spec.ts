import { test, expect, type Page } from '@playwright/test'
import { authStatePath, navigateTo, saveChanges } from '../helpers'

const openNotificationSettings = async (page: Page) => {
  await navigateTo(page, '/settings/notifications')
  await expect(page.getByRole('tab', { name: 'Notification settings' })).toBeVisible({
    timeout: 15_000,
  })
}

const notificationSwitch = (page: Page, name: string) => page.getByRole('switch', { name })

test.describe('Notification settings - Examiner toggle preferences', () => {
  test.use({ storageState: authStatePath('examiner') })

  test('examiner can toggle notification preferences', async ({ page }) => {
    test.setTimeout(60_000)

    await openNotificationSettings(page)

    // All settings are there
    await expect(page.getByRole('combobox', { name: 'New applications' })).toBeVisible()
    await expect(notificationSwitch(page, 'Application review reminder')).toBeVisible()
    await expect(notificationSwitch(page, 'Automatic rejection reminder')).toBeVisible()
    await expect(notificationSwitch(page, 'Presentation draft reminder')).toBeVisible()
    await expect(notificationSwitch(page, 'Presentation invitations')).toBeVisible()
    await expect(notificationSwitch(page, 'Thesis comments')).toBeVisible()

    // Hints explain them
    await expect(page.getByText(/summary email on every new application/i)).toBeVisible()
    await expect(page.getByText(/weekly reminder email/i)).toBeVisible()
    await expect(page.getByText(/rejected automatically within the next seven days/i)).toBeVisible()
    await expect(page.getByText(/invitations to public thesis presentations/i)).toBeVisible()
    await expect(page.getByText(/email for every comment/i)).toBeVisible()

    const presentationSwitch = notificationSwitch(page, 'Presentation invitations')
    const wasChecked = await presentationSwitch.isChecked()
    await presentationSwitch.click()
    await saveChanges(page)
    await expect(presentationSwitch).toBeChecked({ checked: !wasChecked })

    // Restore the original state
    await presentationSwitch.click()
    await saveChanges(page)
    await expect(presentationSwitch).toBeChecked({ checked: wasChecked })
  })

  test('examiner can turn off the automatic rejection reminder (#752)', async ({ page }) => {
    await openNotificationSettings(page)

    // On by default
    const reminderSwitch = notificationSwitch(page, 'Automatic rejection reminder')
    await expect(reminderSwitch).toBeChecked()

    await reminderSwitch.click()
    await saveChanges(page)

    // The choice is stored
    await page.reload()
    await expect(reminderSwitch).not.toBeChecked({ timeout: 15_000 })

    // Restore the default for other tests
    await reminderSwitch.click()
    await saveChanges(page)
    await expect(reminderSwitch).toBeChecked()
  })

  test('examiner notification settings show per-thesis notification toggles', async ({ page }) => {
    await openNotificationSettings(page)

    // The examiner is assigned to theses, each of them has a switch
    await expect(
      notificationSwitch(page, 'Notifications about Automated Code Review').first(),
    ).toBeVisible({ timeout: 10_000 })
  })
})

test.describe('Notification settings - Student preferences', () => {
  test.use({ storageState: authStatePath('student') })

  test('student sees limited notification options', async ({ page }) => {
    await openNotificationSettings(page)

    await expect(notificationSwitch(page, 'Presentation invitations')).toBeVisible()
    await expect(notificationSwitch(page, 'Thesis comments')).toBeVisible()

    // Settings for management are not offered to students
    await expect(page.getByRole('combobox', { name: 'New applications' })).toBeHidden()
    await expect(notificationSwitch(page, 'Application review reminder')).toBeHidden()
    await expect(notificationSwitch(page, 'Automatic rejection reminder')).toBeHidden()
    await expect(notificationSwitch(page, 'Presentation draft reminder')).toBeHidden()

    // The student has theses, each of them has a switch
    await expect(
      notificationSwitch(page, 'Notifications about Automated Code Review').first(),
    ).toBeVisible({ timeout: 10_000 })
  })
})
