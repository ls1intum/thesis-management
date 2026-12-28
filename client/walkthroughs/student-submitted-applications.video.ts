import { expect } from '@playwright/test'
import { showOnlyTopic, storeDocuments } from './demoData'
import { seedId, walkthrough } from './walkthrough'

walkthrough(
  'student-edit-application',
  {
    role: 'student4',
    path: '/dashboard',
    prepare: async (page) => {
      await storeDocuments(page)
      await showOnlyTopic(page, 'Automated Code Review Using Large Language Models')
    },
  },
  async (video, page) => {
    const applications = page.getByRole('region', { name: 'My applications' })

    await video.say('Your dashboard lists your applications and their states.')
    await video.show(applications)

    await video.say('You can edit an application as long as nobody has assessed it.')
    await video.click(applications.getByRole('link', { name: /^Edit/ }).first())
    await expect(page.getByRole('heading', { name: 'Your information' })).toBeVisible()

    await video.say('Check your information and your documents first.')
    const privacy = page.getByRole('checkbox', { name: /privacy/i })
    await video.show(privacy)
    if (!(await privacy.isChecked())) {
      await video.click(privacy)
    }
    await video.click(page.getByRole('button', { name: 'Save and continue', exact: true }))

    await video.say('Then change your motivation, the thesis type or the start date.')
    const motivation = page.getByRole('textbox', { name: 'Motivation', exact: true })
    await video.click(motivation)
    await motivation.press('ControlOrMeta+ArrowDown')
    await page.keyboard.type(' I also reviewed code in two open source projects.', { delay: 38 })

    await video.say('Save your changes. The supervisors see the new version.')
    await video.click(page.getByRole('button', { name: 'Save changes', exact: true }))
    await expect(page.getByRole('button', { name: 'Save changes', exact: true })).toBeHidden()
  },
)

walkthrough(
  'student-book-interview',
  { role: 'student2', path: `/interview_booking/${seedId('e600', 1)}` },
  async (video, page) => {
    await video.say('If you are invited to an interview, open the link in the email.')
    await video.say('The page shows the free slots by day. Choose one that suits you.')
    await video.click(page.getByRole('region', { name: 'Free slots' }).getByRole('radio').nth(1))

    await video.say('Check the time and the place at the bottom, then book the interview.')
    await video.click(page.getByRole('button', { name: 'Book interview' }))
    await expect(page.getByRole('heading', { name: 'Interview scheduled' })).toBeVisible()

    await video.say('The interview is booked. You get an email with all details.')
    await video.show(page.getByRole('region', { name: 'Your interview' }))

    await video.say('If you cannot come, cancel the interview and choose another slot.')
    await video.show(page.getByRole('button', { name: 'Cancel interview' }))
  },
)
