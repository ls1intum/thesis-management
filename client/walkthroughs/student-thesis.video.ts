import type { Page } from '@playwright/test'
import { expect } from '@playwright/test'
import { showSampleDocument } from '../screenshots/pageFixtures'
import { createDocument } from './demoData'
import { seedId, walkthrough } from './walkthrough'

const thesis = (number: number, phase: string) => `/theses/${seedId('d000', number)}?phase=${phase}`

walkthrough(
  'student-upload-proposal',
  {
    role: 'student4',
    path: thesis(13, 'proposal'),
    prepare: (page) =>
      showSampleDocument(page, 'Proposal', 'Predicting Flaky Tests from Code Changes'),
  },
  async (video, page) => {
    const feedback = page.getByRole('list', { name: 'Feedback on the proposal' })
    const proposal = await createDocument(page.context(), 'Proposal', ['Predicting Flaky Tests'])

    await video.say('A thesis starts with the proposal. This page shows your latest version.')
    await video.say('Your supervisors request changes below it.')
    await video.show(feedback)

    await video.say('Tick off a change when you have addressed it.')
    await video.click(feedback.getByRole('checkbox').first())
    await video.click(feedback.getByRole('checkbox').nth(1))

    await video.say('Then upload the new version as a PDF.')
    await video.upload(page.getByRole('button', { name: 'Upload new version' }), proposal)
    await expect(page.getByRole('region', { name: 'Proposal, version 2' })).toBeVisible()

    await video.say('The file history keeps all versions.')
    await video.click(page.getByRole('button', { name: /^File history/ }))

    await video.say('Once your supervisors accept the proposal, the writing phase starts.')
    await video.show(page.getByRole('navigation', { name: 'Phases' }))
  },
)

walkthrough(
  'student-upload-thesis',
  {
    role: 'student',
    path: thesis(1, 'thesis'),
    prepare: (page: Page) =>
      showSampleDocument(page, 'Thesis', 'Automated Code Review Using Large Language Models'),
  },
  async (video, page) => {
    const checklist = page.getByRole('region', { name: 'Before the final submission' })
    const [document, slides] = [
      await createDocument(page.context(), 'Thesis', ['Automated Code Review']),
      await createDocument(page.context(), 'Presentation', ['Automated Code Review']),
    ]

    await video.say('This checklist shows which files you need for the final submission.')
    await video.show(checklist)

    await video.say('Upload a new version of your thesis whenever you want feedback.')
    await video.upload(checklist.getByRole('button', { name: 'New version of Thesis' }), document)
    await expect(page.getByRole('region', { name: 'Thesis, version 2' })).toBeVisible()

    await video.say('Upload the other required files too. The file history keeps every version.')
    await video.upload(
      checklist.getByRole('button', { name: 'Upload Presentation', exact: true }),
      slides,
    )
    await video.click(checklist.getByRole('button', { name: /^File history/ }))

    await video.say('Below, you find a preview of the thesis, the feedback and the comments.')
    await video.show(page.getByRole('region', { name: 'Comments', exact: true }))

    await video.say('When everything is ready, press "Mark as final".')
    await video.click(checklist.getByRole('button', { name: 'Mark as final' }))

    await video.say('After you confirm, only your supervisors can change the files.')
    await video.say(
      'Submit your thesis in the university portal as well. That is the official submission.',
    )
  },
)

walkthrough(
  'student-create-presentation',
  { role: 'student', path: thesis(1, 'presentation') },
  async (video, page) => {
    const dialog = page.getByRole('dialog', { name: 'Create presentation draft' })
    const date = new Date()
    date.setDate(date.getDate() + 28)
    const day = [date.getFullYear(), date.getMonth() + 1, date.getDate()]
      .map((part) => String(part).padStart(2, '0'))
      .join('-')

    await video.say('Plan your presentations here. Your thesis needs an abstract first.')
    await video.click(page.getByRole('button', { name: 'Create presentation draft' }))

    await video.say('Choose the type and the language.')
    await video.choose(dialog.getByRole('combobox', { name: 'Type' }), /final/i)
    await video.choose(dialog.getByRole('combobox', { name: 'Language' }), /english/i)

    await video.say('Enter the date and the room, or a link for an online presentation.')
    const time = dialog.getByRole('combobox', { name: 'Date and time' })
    await video.replace(time, `${day} 14:00`)
    await time.press('Tab')
    await video.type(dialog.getByRole('textbox', { name: 'Location' }), 'Room 00.08.038')

    await video.say('A public presentation is listed for everybody. A private one is not.')
    await video.show(dialog.getByText('Visibility').first())

    await video.say('Create the draft. Your supervisors check and schedule it.')
    await video.click(dialog.getByRole('button', { name: 'Create draft' }))
    await expect(dialog).toBeHidden()

    await video.say('Until then, you can still edit or delete the draft in its menu.')
    await video.click(page.getByRole('button', { name: /More actions for Final presentation/ }))
  },
)

walkthrough('student-settings', { role: 'student3', path: '/settings' }, async (video, page) => {
  await video.say('Open the settings to keep your profile up to date.')
  const semester = page.getByLabel('Semester in this program')
  await video.replace(semester, '4')

  await video.say('Your interests and skills help supervisors to find the right topic for you.')
  const skills = page.getByRole('textbox', { name: 'Special skills', exact: true })
  await video.click(skills)
  await skills.press('ControlOrMeta+ArrowDown')
  await page.keyboard.type(', Docker', { delay: 60 })

  await video.say('Agree to the privacy notice and save your changes with the bar at the bottom.')
  await video.click(page.getByRole('checkbox', { name: /privacy notice/ }))
  await video.saveChanges()

  await video.say('In the notification settings, you decide which emails you get.')
  await video.click(page.getByRole('tab', { name: 'Notification settings' }))
  await video.click(page.getByRole('switch', { name: 'Presentation invitations' }))
  await video.saveChanges()

  await video.say('You can also turn off the emails about a single thesis.')
  await video.show(page.getByRole('region', { name: 'Emails about single theses' }))

  await video.say('Under "Account", you manage passkeys and see where you are signed in.')
  await video.click(page.getByRole('tab', { name: 'Account' }))

  await video.say('There you can also request your data or delete your account.')
  await video.show(page.getByRole('region', { name: 'Data export' }))
})
