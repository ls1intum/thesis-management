import { expect } from '@playwright/test'
import { showSampleDocument } from '../screenshots/pageFixtures'
import { createDocument } from './demoData'
import { seedId, walkthrough } from './walkthrough'

const thesis = (number: number, phase: string) => `/theses/${seedId('d000', number)}?phase=${phase}`

walkthrough(
  'staff-review-proposal',
  {
    role: 'supervisor',
    path: thesis(2, 'proposal'),
    prepare: (page) =>
      showSampleDocument(
        page,
        'Proposal',
        'CI Pipeline Optimization Through Intelligent Test Selection',
      ),
  },
  async (video, page) => {
    const dialog = page.getByRole('dialog', { name: 'Request changes' })
    const change = dialog.getByRole('textbox', { name: 'What should change?' })

    await video.say('Read the proposal of the student here or in full screen.')
    await video.say('If something is missing, request changes.')
    await video.click(page.getByRole('button', { name: 'Request changes' }))

    await video.say('Describe one change per entry, so that the student can tick it off.')
    await video.type(
      change.first(),
      'Explain how you choose the three projects for the evaluation.',
    )

    await video.say('The category and the severity help the student to plan the work.')
    await video.choose(dialog.getByRole('combobox', { name: 'Category' }).first(), /methodology/i)
    await video.choose(dialog.getByRole('combobox', { name: 'Severity' }).first(), /major/i)

    await video.say('Add more entries if needed, then send your request.')
    await video.click(dialog.getByRole('button', { name: 'Add entry' }))
    await video.type(change.nth(1), 'Number the figures.')
    await video.click(dialog.getByRole('button', { name: 'Request changes' }))
    await expect(dialog).toBeHidden()

    await video.say('The student gets an email. You see here which changes are already done.')
    await video.show(page.getByRole('list', { name: 'Feedback on the proposal' }))

    await video.say('Once the proposal is good, accept it. The writing phase starts then.')
    await video.click(page.getByRole('button', { name: 'Accept proposal' }))
  },
)

walkthrough(
  'staff-add-comments',
  {
    role: 'supervisor',
    path: thesis(1, 'thesis'),
    prepare: (page) =>
      showSampleDocument(page, 'Thesis', 'Automated Code Review Using Large Language Models'),
  },
  async (video, page) => {
    const comments = page.getByRole('region', { name: 'Comments', exact: true })
    const internal = page.getByRole('region', { name: 'Internal comments' })
    const notes = await createDocument(page.context(), 'Review notes', [
      'Chapter 3: explain the selection of the pull requests',
      'Chapter 4: add the number of reviewers to table 2',
    ])

    await video.say('The comments below the thesis are for you and the student.')
    await video.type(
      comments.getByRole('textbox', { name: 'Comment' }),
      'Chapter 3 reads well. My notes are in the file.',
    )

    await video.say('You can attach a file, for example your notes as a PDF.')
    await video.upload(comments.getByRole('button', { name: 'Attach file' }), notes, 'Attach')

    await video.say('Post the comment. The student gets an email.')
    await video.click(comments.getByRole('button', { name: 'Post comment' }))
    await expect(comments.getByText('My notes are in the file.')).toBeVisible()

    await video.say('Internal comments are for supervisors and examiners. Students never see them.')
    await video.type(
      internal.getByRole('textbox', { name: 'Comment' }),
      'Please check the evaluation plan before our meeting.',
    )
    await video.click(internal.getByRole('button', { name: 'Post comment' }))
    await expect(internal.getByText('Please check the evaluation plan')).toBeVisible()
  },
)

walkthrough(
  'staff-schedule-presentation',
  { role: 'supervisor', path: thesis(18, 'presentation') },
  async (video, page) => {
    const dialog = page.getByRole('dialog', { name: 'Schedule presentation' })

    await video.say('Students propose their presentation as a draft. Check the date and the place.')
    await video.show(page.getByRole('region', { name: 'Presentations' }))

    await video.say('If everything fits, press "Schedule presentation".')
    await video.click(page.getByRole('button', { name: 'Schedule presentation' }).first())

    await video.say('Choose who is invited: your group, students who write a thesis, or others.')
    const students = dialog.getByRole('checkbox', { name: /Invite students/ })
    await video.show(students)
    await video.type(
      dialog.getByRole('textbox', { name: 'More email addresses' }),
      'guest@example.org',
    )
    await page.keyboard.press('Enter')

    await video.say('Everybody who is invited gets an email with a calendar entry.')
    await video.click(dialog.getByRole('button', { name: 'Schedule presentation' }))
    await expect(dialog).toBeHidden()

    await video.say('To change or delete the presentation later, open this menu.')
    await video.click(page.getByRole('button', { name: /More actions for Final presentation/ }))
  },
)

walkthrough(
  'staff-assess-thesis',
  { role: 'supervisor', path: thesis(14, 'assessment') },
  async (video, page) => {
    const dialog = page.getByRole('dialog', { name: 'Add assessment' })
    const component = dialog.getByRole('group', { name: /^Component \d+$/ })

    await video.say('After the submission, assess the thesis. The student never sees this page.')
    await video.click(page.getByRole('button', { name: 'Add assessment' }))

    await video.say('Summarize the thesis, its strengths and its weaknesses.')
    await video.type(
      dialog.getByRole('textbox', { name: 'Summary' }),
      'The thesis develops automated hints and evaluates them in a course with 400 students.',
    )
    await video.type(
      dialog.getByRole('textbox', { name: 'Strengths' }),
      'Careful evaluation with a control group.',
    )
    await video.type(
      dialog.getByRole('textbox', { name: 'Weaknesses' }),
      'The related work is short.',
    )

    await video.say('Grade each component of the grading scheme of your research group.')
    for (const [index, grade] of ['1.3', '1.0', '1.7'].entries()) {
      await video.type(component.nth(index).getByRole('textbox', { name: 'Grade' }), grade)
    }

    await video.say('The suggested grade follows from the weights. You can change it.')
    await video.show(dialog.getByRole('textbox', { name: 'Grade suggestion' }))

    await video.say('Submit the assessment. The examiner decides on the final grade.')
    await video.click(dialog.getByRole('button', { name: 'Submit assessment' }))
    await expect(dialog).toBeHidden()

    await video.say('You can edit the assessment, or download it as a PDF for your records.')
    await video.show(page.getByRole('button', { name: /Download as PDF/ }))
  },
)

walkthrough(
  'staff-final-grade',
  { role: 'examiner2', path: thesis(3, 'assessment') },
  async (video, page) => {
    const dialog = page.getByRole('dialog', { name: 'Add final grade' })

    await video.say('As the examiner, read the assessment and the suggested grade first.')
    await video.show(page.getByRole('region', { name: 'Assessment' }))

    await video.say('Then open the phase "Grade" and add the final grade.')
    await video.click(
      page.getByRole('navigation', { name: 'Phases' }).getByRole('link', { name: /Grade/ }),
    )
    await video.click(page.getByRole('button', { name: 'Add final grade' }))
    await video.type(dialog.getByRole('textbox', { name: 'Final grade' }), '1.7')

    await video.say('The student sees your feedback on the thesis page and in the email.')
    await video.type(
      dialog.getByRole('textbox', { name: 'Feedback' }),
      'Excellent work with a convincing evaluation.',
    )

    await video.say('Decide who can see the thesis after its completion.')
    await video.show(dialog.getByRole('combobox', { name: 'Visibility of the thesis' }))
    await video.click(dialog.getByRole('button', { name: 'Submit grade' }))
    await expect(dialog).toBeHidden()

    await video.say('When everything is done, mark the thesis as finished.')
    await video.click(page.getByRole('button', { name: 'Mark thesis as finished' }))
    await expect(page.getByText('Thesis successfully marked as finished')).toBeVisible()

    await video.say(
      'Submit the grade to the university as well. Thesis Management does not do this.',
    )
  },
)
