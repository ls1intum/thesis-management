import { expect } from '@playwright/test'
import { seedId, walkthrough } from './walkthrough'

walkthrough('staff-create-topic', { role: 'examiner', path: '/topics' }, async (video, page) => {
  const dialog = page.getByRole('dialog', { name: 'Create topic' })
  const title = 'Test Prioritization for Monorepos'

  await video.say('"Manage topics" lists the topics of your research group. Create a new one here.')
  await video.click(page.getByRole('button', { name: 'Create topic', exact: true }))

  await video.say('Enter a title that tells students what the thesis is about.')
  await video.type(dialog.getByRole('textbox', { name: 'Title' }), title)

  await video.say('Choose the thesis types. Without a choice, the topic is open for all types.')
  const types = dialog.getByRole('combobox', { name: 'Thesis types' })
  await video.choose(types, /master/i)
  await types.press('Escape')

  await video.say('Choose the examiner and one or more supervisors.')
  const examiner = dialog.getByRole('combobox', { name: 'Examiner', exact: true })
  await video.choose(examiner, /Anna Berger/)
  await examiner.press('Escape')
  const supervisors = dialog.getByRole('combobox', { name: 'Supervisors', exact: true })
  await video.choose(supervisors, /Jonas Weber/)
  await supervisors.press('Escape')

  await video.say('Describe the problem. Requirements, goals and references are optional.')
  await video.type(
    dialog.getByRole('textbox', { name: 'Problem statement' }),
    'In large repositories, every change runs thousands of tests. Developers wait too long until the first failure appears.',
  )
  await video.type(
    dialog.getByRole('textbox', { name: 'Goals' }),
    'Order the tests so that failures appear as early as possible.',
  )

  await video.say('Save the topic as a draft, or create it to publish it on the start page.')
  await video.click(dialog.getByRole('button', { name: 'Create topic' }))
  await expect(dialog).toBeHidden()

  await video.say('Students can now find the topic and apply for it.')
  await video.show(page.getByRole('table').getByText(title).first())
})

walkthrough(
  'staff-review-application',
  { role: 'examiner', path: '/applications' },
  async (video, page) => {
    const main = page.locator('main')
    const dialog = page.getByRole('dialog', { name: 'Accept application' })

    await video.say('This list shows the applications to your topics that nobody has assessed yet.')
    await video.click(
      page
        .getByRole('list', { name: 'Applications' })
        .getByRole('button', { name: /Amir Rahimi.*Continuous Integration/ }),
    )
    await expect(main.getByRole('heading', { name: /Amir Rahimi/ })).toBeVisible()

    await video.say('Read the motivation, the profile and the documents of the student.')
    await video.show(main.getByText('I am interested in DevOps').first())

    await video.say('The internal comment is only visible to supervisors and examiners.')
    await video.type(
      main.getByRole('textbox', { name: /comment/i }).first(),
      'Good experience with pipelines, fits well.',
    )

    await video.say('Accept or reject the application here, or add the student to the interviews.')
    await video.click(page.getByRole('button', { name: 'Accept…' }))

    await video.say('Check the title, the type, the language and the people of the thesis.')
    await video.choose(dialog.getByRole('combobox', { name: 'Thesis language' }), /english/i)

    await video.say('Closing the topic also rejects all other applications for it.')
    await video.show(dialog.getByRole('checkbox', { name: 'Close topic' }))

    await video.say('"Accept application" creates the thesis and informs the student.')
    await video.click(dialog.getByRole('button', { name: 'Accept application' }))
    await expect(dialog).toBeHidden()
  },
)

walkthrough(
  'staff-interview-from-application',
  { role: 'examiner', path: `/applications/${seedId('c000', 14)}` },
  async (video, page) => {
    await video.say('You can start interviews directly from an application.')
    await video.show(page.getByRole('heading', { name: /Amir Rahimi/ }))

    await video.say('Press "Add to interviews". This creates the interview process of the topic.')
    await video.click(page.getByRole('button', { name: 'Add to interviews' }))
    await expect(page.getByText('The student is added to the interviews')).toBeVisible()

    await video.say('Add other applicants of the same topic in the same way.')

    await video.say('You find the new process under "Interviews".')
    await video.click(page.getByRole('link', { name: 'Interviews', exact: true }))
    await video.click(
      page.locator('main').getByRole('link', { name: 'Energy Consumption of Build Systems' }),
    )
    await expect(page.getByRole('heading', { name: 'Interview management' })).toBeVisible()

    await video.say('Now add interview slots and invite the student.')
    await video.show(page.getByRole('region', { name: 'Interviewees' }))
  },
)
