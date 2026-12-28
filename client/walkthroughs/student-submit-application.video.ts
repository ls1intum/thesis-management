import { expect, test } from '@playwright/test'
import { authStatePath } from '../e2e/helpers'
import { createDocument, showOnlyTopic } from './demoData'
import { Recorder } from './recorder'

test.use({ storageState: authStatePath('student4') })

test('student-submit-application', async ({ context, page }) => {
  const examinationReport = await createDocument(context, 'Examination report', [
    'Introduction to Software Engineering: 1.3',
    'Databases: 1.7',
    'Operating Systems: 2.0',
    'Patterns in Software Engineering: 1.0',
  ])
  const cv = await createDocument(context, 'Curriculum vitae', [
    'Lena Huber, Munich',
    "Master's program Computer Science, 3rd semester",
    'Working student in software development',
  ])
  const topic = 'Continuous Integration Pipeline Optimization'

  await showOnlyTopic(page, topic)
  await page.goto('/')
  await expect(page.getByRole('link', { name: topic, exact: true })).toBeVisible()
  await page.waitForLoadState('networkidle')

  const video = new Recorder(page, 'student-submit-application')
  await video.start()

  await video.say(
    'After you log in, the start page lists all open topics. Open one that interests you.',
  )
  await video.click(page.locator('main').getByRole('link', { name: topic, exact: true }))
  await expect(page.getByRole('heading', { name: topic, level: 1 })).toBeVisible()

  await video.say('The topic page describes the problem, the requirements and the goals.')
  await video.show(page.getByRole('region', { name: 'Goals' }))
  await video.say('If the topic fits, start your application with "Apply".')
  await video.click(page.getByRole('link', { name: 'Apply', exact: true }))
  await expect(page.getByRole('heading', { name: 'Your information' })).toBeVisible()

  await video.say('The form is filled in from your profile. Check it and add what is missing.')
  const semester = page.getByLabel('Semester in this program')
  await video.click(semester)
  await semester.press('ControlOrMeta+a')
  await page.keyboard.type('3', { delay: 40 })
  const skills = page.getByRole('textbox', { name: 'Special skills', exact: true })
  await video.click(skills)
  await skills.press('ControlOrMeta+ArrowDown')
  await page.keyboard.type(', Python, GitHub Actions', { delay: 38 })

  await video.say(
    'Upload your examination report and your CV as PDF files. The bachelor report is optional.',
  )
  for (const [label, file] of [
    ['Examination report', examinationReport],
    ['CV', cv],
  ] as const) {
    await video.chooseFile(
      page.getByRole('group', { name: label, exact: true }).getByText(/^Choose a file/),
      file,
    )
  }

  await video.say('Agree to the privacy notice. "Save and continue" also updates your profile.')
  await video.click(page.getByRole('checkbox', { name: /privacy/i }))
  await video.click(page.getByRole('button', { name: 'Save and continue', exact: true }))
  await expect(page.getByRole('heading', { name: 'Your application' })).toBeVisible()

  await video.say('Choose the thesis type and check the date on which you would like to start.')
  await video.click(page.getByRole('combobox', { name: 'Thesis type' }))
  await video.click(page.getByRole('option', { name: /master/i }))

  await video.say('Explain briefly why you want to work on this topic.')
  await video.type(
    page.getByRole('textbox', { name: 'Motivation', exact: true }),
    'In my last project we waited 40 minutes for every build. I would like to find out which tests can be skipped without missing defects.',
  )

  await video.say('Submit your application. You can still edit it until it is reviewed.')
  await video.click(page.getByRole('button', { name: 'Submit application', exact: true }))
  await expect(page.getByRole('heading', { name: 'Application submitted' })).toBeVisible()

  await video.say(
    'You get an email with a copy. Your dashboard shows the state of your application.',
  )
  await video.click(page.getByRole('link', { name: 'Go to the dashboard' }))
  await expect(page.getByRole('region', { name: 'My applications' })).toBeVisible()
  await video.show(page.getByRole('region', { name: 'My applications' }))
  await page.waitForTimeout(1500)

  await video.finish()
})
