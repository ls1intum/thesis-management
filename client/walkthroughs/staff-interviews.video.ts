import { expect } from '@playwright/test'
import { seedId, walkthrough } from './walkthrough'

const PROCESS = { role: 'examiner2', path: `/interviews/${seedId('e600', 1)}` } as const

walkthrough(
  'staff-create-interview-process',
  { role: 'examiner', path: '/interviews' },
  async (video, page) => {
    const dialog = page.getByRole('dialog', { name: 'Create interview process' })

    await video.say('Interviews help you to choose between several applicants of a topic.')
    await video.click(page.getByRole('button', { name: 'New interview process' }))

    await video.say('Search for the topic. Topics that already have interviews are not listed.')
    await video.choose(
      dialog.getByRole('combobox', { name: 'Topic' }),
      /Explainable Test Failure Analysis/,
      'Explainable',
    )

    await video.say('Choose the applicants you want to interview. You can add others later.')
    await video.click(dialog.getByRole('button', { name: 'Select all' }))

    await video.say('Create the process. The students do not get an email yet.')
    await video.click(dialog.getByRole('button', { name: 'Create interview process' }))
    await expect(dialog).toBeHidden()

    await video.say('Open the process to add interview slots and to invite the interviewees.')
    await video.click(page.getByRole('link', { name: 'Explainable Test Failure Analysis' }))
    await expect(page.getByRole('heading', { name: 'Interview management' })).toBeVisible()
    await video.show(page.getByRole('region', { name: 'Interviewees' }))
  },
)

walkthrough('staff-add-interviewees', PROCESS, async (video, page) => {
  const dialog = page.getByRole('dialog', { name: 'Add interviewees' })

  await video.say('The page of an interview process lists everybody you want to interview.')
  await video.show(page.getByRole('heading', { name: 'Interviewees', exact: true }))
  await video.say('Press "Add interviewees" to add more applicants of the topic.')
  await video.click(page.getByRole('button', { name: 'Add interviewees' }))

  await video.say('The dialog lists the applicants whose application is not assessed yet.')
  await video.click(dialog.getByRole('checkbox', { name: /Leo Santos/ }))
  await video.click(dialog.getByRole('checkbox', { name: /Mei Chen/ }))

  await video.say('Add them to the process. They do not get an email yet.')
  await video.click(dialog.getByRole('button', { name: 'Add interviewees' }))
  await expect(dialog).toBeHidden()

  await video.say('New interviewees are "Uncontacted" until you invite them.')
  await video.click(
    page.getByRole('group', { name: 'State' }).getByRole('button', { name: 'Uncontacted' }),
  )
  await video.show(page.getByRole('listitem', { name: 'Leo Santos' }))
})

walkthrough('staff-create-interview-slots', PROCESS, async (video, page) => {
  const dialog = page.getByRole('dialog', { name: 'Add or edit slots' })

  await video.say('Interviewees choose from the slots that you offer. Add slots here.')
  await video.click(page.getByRole('button', { name: 'Add or edit slots' }))

  await video.say('Choose the interview length and the break between two interviews.')
  await video.click(
    dialog
      .getByRole('group', { name: 'Interview length' })
      .last()
      .getByRole('button', { name: '45 min' }),
  )
  await video.click(
    dialog
      .getByRole('group', { name: 'Break between interviews' })
      .last()
      .getByRole('button', { name: '15 min' }),
  )

  await video.say('Choose one or more days in the calendar.')
  const calendar = dialog.getByRole('group', { name: 'Days with interviews' })
  await video.click(calendar.getByRole('button', { name: 'Next month' }))
  await video.click(calendar.getByRole('button', { name: /^Thursday/ }).nth(3))

  await video.say('Add a range. It is divided into slots with the length and break you chose.')
  await video.click(dialog.getByRole('button', { name: 'Add range' }).last())
  const start = dialog.getByRole('combobox', { name: 'Start time' }).last()
  await video.replace(start, '09:00')
  await start.press('Tab')
  const end = dialog.getByRole('combobox', { name: 'End time' }).last()
  await video.replace(end, '12:00')
  await end.press('Tab')

  await video.say('Enter the room, or the link of an online meeting.')
  await video.type(dialog.getByRole('textbox', { name: 'Location' }).last(), 'Room 01.07.023')

  await video.say('Save the slots. Invited students can book them right away.')
  await video.click(dialog.getByRole('button', { name: 'Save slots' }))
  await expect(dialog).toBeHidden()

  await video.say('The page shows all slots by day. Use the arrows to see later ones.')
  await video.click(page.getByRole('button', { name: 'Show later slots' }))
})

walkthrough('staff-invite-interviewees', PROCESS, async (video, page) => {
  const interviewees = page.getByRole('list', { name: 'Interviewees' })
  const dialog = page.getByRole('dialog', { name: 'Send invitations' })

  await video.say('Invite several interviewees at once with "Select for invitations".')
  await video.click(page.getByRole('button', { name: 'Select for invitations' }))

  await video.say('Choose the people who should get an invitation.')
  await video.click(interviewees.getByRole('checkbox', { name: /Nadia Hassan/ }))
  await video.click(interviewees.getByRole('checkbox', { name: /Tom Becker/ }))

  await video.say('Send the invitations. Make sure that there are enough free slots.')
  await video.click(page.getByRole('button', { name: 'Send 2 invitations' }))
  await video.click(dialog.getByRole('button', { name: /^Send/ }))
  await expect(dialog).toBeHidden()

  await video.say(
    'Everybody gets an email with a link to choose a slot. Their state is now "Invited".',
  )
  await video.show(page.getByRole('listitem', { name: 'Nadia Hassan' }))
})

walkthrough('staff-invite-interviewee', PROCESS, async (video, page) => {
  await video.say('To invite one person, press "Invite" next to the name.')
  await video.click(page.getByRole('button', { name: 'Invite Clara Winter' }))
  await expect(page.getByText('Invitation sent')).toBeVisible()

  await video.say('The email with the booking link is sent right away.')
  await video.show(page.getByRole('listitem', { name: 'Clara Winter' }))

  await video.say('If somebody does not answer, "Invite again" sends the email once more.')
  await video.show(page.getByRole('button', { name: 'Invite again: Clara Winter' }))
})

walkthrough('staff-assign-interviewee', PROCESS, async (video, page) => {
  const dialog = page.getByRole('dialog', { name: 'Assign interviewee' })

  await video.say('If you agreed on a time with a student, assign the slot yourself.')
  await video.click(page.getByRole('button', { name: /^Assign the slot/ }).first())

  await video.say('Choose the interviewee. You can choose everybody who has no slot yet.')
  await video.click(dialog.getByRole('radio', { name: /Jan Novak/ }))

  await video.say('The student gets an email with the details of the interview.')
  await video.click(dialog.getByRole('button', { name: 'Assign interviewee' }))
  await expect(dialog).toBeHidden()

  await video.say('The slot is booked now. If something changes, cancel the interview here.')
  await video.show(page.getByRole('button', { name: 'Cancel the interview with Jan Novak' }))
})

walkthrough('staff-assess-interviewee', PROCESS, async (video, page) => {
  await video.say('After the interview, open the interviewee to write down your impression.')
  await video.click(
    page.getByRole('list', { name: 'Interviewees' }).getByRole('link', { name: 'Elif Demir' }),
  )
  const assessment = page.getByRole('region', { name: 'Assessment' })
  await expect(assessment).toBeVisible()

  await video.say('The application of the student is next to the assessment.')
  await video.say('Choose a score. It is saved right away and completes the interview.')
  await video.click(assessment.getByRole('radio', { name: 'Great candidate' }))

  await video.say('Write a note. It is saved while you type.')
  await video.type(
    assessment.getByRole('textbox', { name: 'Interview note' }),
    'Solid knowledge of time series. Explained the trade-offs of three algorithms and asked good questions.',
  )
  await expect(assessment.getByText('Saved', { exact: true })).toBeVisible()

  await video.say('Go back to all interviewees to compare the scores and to accept somebody.')
  await video.click(page.getByRole('link', { name: 'All interviewees' }))
  await video.show(page.getByRole('listitem', { name: 'Elif Demir' }))
})
