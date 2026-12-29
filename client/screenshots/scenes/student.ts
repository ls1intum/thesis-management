import type { Scene } from '../types'
import {
  dismissPasskeyPrompt,
  expectVisible,
  goto,
  gotoPhase,
  hideMessages,
  section,
  settle,
} from '../helpers'
import { chooseFile, createTestPdfBuffer } from '../../e2e/helpers'
import {
  firstReviewFeedback,
  mockAutoReview,
  mockReviewProgress,
  rewriteThesis,
  secondReviewThesis,
} from '../aiFixtures'
import { showSampleDocument, withAbstract, withRequestedChange } from '../pageFixtures'

/**
 * Known seed IDs (see server/src/main/resources/db/changelog/manual/
 * seed_dev_test_data.sql). Referenced by scenes that need a specific state —
 * following the same pattern the e2e specs use.
 */
const SEED_THESIS_WRITING = '00000000-0000-4000-d000-000000000001' // 'student' assigned
const SEED_THESIS_PROPOSAL = '00000000-0000-4000-d000-000000000002' // 'student2' assigned, PROPOSAL state
const THESIS_WRITING_TITLE = 'Automated Code Review Using Large Language Models'
const SEED_OPEN_TOPIC = '00000000-0000-4000-b000-000000000002' // CI Pipeline Optimization
const SEED_INTERVIEW_PROCESS = '00000000-0000-4000-e600-000000000001'

/**
 * The `filename` values match the placeholders spelled out in that guide, so
 * running the capture job produces images that "just work" when dropped into
 * `documentation/static/img/screenshots/`.
 *
 * To add a new student screenshot:
 *   1. Add a placeholder to student-guide.md with the desired filename.
 *   2. Append a `Scene` object here whose `filename` matches.
 *   3. Re-run `./capture-screenshots.sh`.
 */
export const studentScenes: Scene[] = [
  {
    filename: 'student-02-landing-topics',
    description: 'Public landing page with the open topics, search and filters',
    role: 'anonymous',
    run: async (page) => {
      await goto(page, '/')
      await expectVisible(page.locator('a[href^="/topics/"]').first())
      await settle(page)
    },
  },
  {
    filename: 'student-03-topic-detail',
    description: 'Page of an open topic with its details and the "Apply" button',
    role: 'student',
    run: async (page) => {
      await goto(page, `/topics/${SEED_OPEN_TOPIC}`)
      await dismissPasskeyPrompt(page)
      await expectVisible(page.getByRole('heading', { level: 1 }))
      await settle(page)
    },
  },
  {
    filename: 'student-04-application-userinfo',
    description: 'Application — "Your information" step',
    role: 'student',
    run: async (page) => {
      // With a topic in the address, the application starts at the second step
      await goto(page, `/submit-application/${SEED_OPEN_TOPIC}`)
      await dismissPasskeyPrompt(page)
      await expectVisible(section(page, 'About you'))
      await settle(page)
    },
  },
  {
    filename: 'student-05-application-motivation',
    description: 'Application — last step with thesis type, start date and motivation',
    role: 'student',
    run: async (page) => {
      // The last step only opens once the information is complete
      await goto(page, `/submit-application/${SEED_OPEN_TOPIC}`)
      await dismissPasskeyPrompt(page)
      await expectVisible(section(page, 'About you'))

      for (const label of ['Examination report', 'CV', 'Bachelor report']) {
        await chooseFile(page, label, {
          name: `${label.toLowerCase().replace(/ /g, '-')}.pdf`,
          mimeType: 'application/pdf',
          buffer: createTestPdfBuffer(),
        })
      }
      await page.getByRole('checkbox', { name: /privacy/i }).check()
      await page.getByRole('button', { name: 'Save and continue', exact: true }).click()

      await expectVisible(page.getByRole('combobox', { name: 'Thesis type' }))
      await settle(page)
    },
  },
  {
    filename: 'student-06-application-list',
    description: 'Dashboard — "My applications" with their states',
    role: 'student',
    run: async (page) => {
      await goto(page, '/dashboard')
      await dismissPasskeyPrompt(page)
      const applications = section(page, 'My applications')
      await expectVisible(applications)
      await settle(page)
      return applications
    },
  },
  {
    // Seed process 1 = interviews for topic 3 (anomaly detection). student4 has a booked slot there,
    // so this scene shows the confirmation and not the free slots.
    filename: 'student-07-interview-booking',
    description: 'Interview page — the booked slot',
    role: 'student4',
    run: async (page) => {
      await goto(page, `/interview_booking/${SEED_INTERVIEW_PROCESS}`)
      await dismissPasskeyPrompt(page)
      await expectVisible(page.getByText(/real-time anomaly detection/i).first())
      await settle(page)
    },
  },
  {
    filename: 'student-08-thesis-header',
    description: 'Thesis page — title, phases and the current phase',
    role: 'student',
    run: async (page) => {
      await rewriteThesis(page, SEED_THESIS_WRITING, withAbstract)
      await showSampleDocument(page, 'Thesis', THESIS_WRITING_TITLE)
      await goto(page, `/theses/${SEED_THESIS_WRITING}`)
      await dismissPasskeyPrompt(page)
      await expectVisible(page.getByRole('navigation', { name: 'Phases' }))
      await settle(page)
    },
  },
  {
    filename: 'student-09-proposal',
    description: 'Proposal phase — the accepted proposal with its versions and feedback',
    role: 'student',
    fullPage: true,
    run: async (page) => {
      await rewriteThesis(page, SEED_THESIS_WRITING, withAbstract)
      await showSampleDocument(page, 'Proposal', THESIS_WRITING_TITLE)
      await gotoPhase(page, SEED_THESIS_WRITING, 'proposal')
      await expectVisible(section(page, 'Feedback'))
      await settle(page)
    },
  },
  {
    filename: 'student-10-writing',
    description: 'Thesis phase — what is left before the submission, and the files',
    role: 'student',
    fullPage: true,
    run: async (page) => {
      await rewriteThesis(page, SEED_THESIS_WRITING, withAbstract)
      await showSampleDocument(page, 'Thesis', THESIS_WRITING_TITLE)
      await gotoPhase(page, SEED_THESIS_WRITING, 'thesis')
      await expectVisible(page.getByText('Before the final submission'))
      await settle(page)
    },
  },
  {
    filename: 'student-11-feedback',
    description: 'Feedback on a proposal (student view)',
    role: 'student',
    run: async (page) => {
      await gotoPhase(page, SEED_THESIS_WRITING, 'proposal')
      const feedback = section(page, 'Feedback')
      await expectVisible(feedback)
      await settle(page)
      return feedback
    },
  },
  {
    filename: 'student-17-ai-feedback',
    description:
      'Proposal feedback after the first "Get AI feedback" run — score, summary and entries with severity, category and version',
    role: 'student2',
    run: async (page) => {
      // Start from a proposal without feedback, then answer the review with four findings.
      await rewriteThesis(page, SEED_THESIS_PROPOSAL, (thesis) => ({
        ...thesis,
        feedback: (thesis.feedback ?? []).filter(
          (item: { type: string }) => item.type !== 'PROPOSAL',
        ),
        aiReviewSummaries: [],
      }))
      await mockAutoReview(page, SEED_THESIS_PROPOSAL, firstReviewFeedback)

      await gotoPhase(page, SEED_THESIS_PROPOSAL, 'proposal')
      await page.getByRole('button', { name: 'Get AI feedback' }).click()
      await expectVisible(page.getByText('Missing AI transparency statement').first())
      await hideMessages(page)
      await settle(page)
      return section(page, 'Feedback')
    },
  },
  {
    filename: 'student-18-ai-review-progress',
    description: 'Live progress in the feedback section while the AI review is running',
    role: 'student2',
    run: async (page) => {
      await rewriteThesis(page, SEED_THESIS_PROPOSAL, withRequestedChange)
      await mockReviewProgress(page)
      await mockAutoReview(page, SEED_THESIS_PROPOSAL, (thesis) => thesis, { hold: true })

      await gotoPhase(page, SEED_THESIS_PROPOSAL, 'proposal')
      await page.getByRole('button', { name: 'Get AI feedback' }).click()
      await expectVisible(page.getByText(/checks finished/))
      await expectVisible(page.getByText('Checking earlier feedback'))
      await settle(page)
      return section(page, 'Feedback')
    },
  },
  {
    filename: 'student-19-ai-feedback-iteration',
    viewport: { width: 1440, height: 2400 },
    description:
      'Feedback after reviewing a second proposal version — resolved entry, follow-up, and a "Discuss with supervisor" entry',
    role: 'student2',
    run: async (page) => {
      await rewriteThesis(page, SEED_THESIS_PROPOSAL, secondReviewThesis)

      await gotoPhase(page, SEED_THESIS_PROPOSAL, 'proposal')
      await expectVisible(page.getByText('Resolved since the last review'))
      // The viewport is tall enough for the whole section, so the sticky page header never
      // overlaps it.
      await settle(page)
      return section(page, 'Feedback')
    },
  },
  {
    filename: 'student-12-presentation-draft',
    description: 'Dialog for a new presentation draft, opened from the thesis page',
    role: 'student',
    run: async (page) => {
      await rewriteThesis(page, SEED_THESIS_WRITING, withAbstract)
      await gotoPhase(page, SEED_THESIS_WRITING, 'presentation')
      await page.getByRole('button', { name: /create presentation draft/i }).click()
      await expectVisible(page.getByRole('dialog'))
      await settle(page)
    },
  },
  {
    filename: 'student-14-overview-gantt',
    description: 'Theses of a student as a timeline',
    role: 'student',
    run: async (page) => {
      await goto(page, '/overview')
      await dismissPasskeyPrompt(page)
      await settle(page)
    },
  },
  {
    filename: 'student-15-settings-notifications',
    description: 'Settings — notifications (student view)',
    role: 'student',
    run: async (page) => {
      await goto(page, '/settings/notifications')
      await dismissPasskeyPrompt(page)
      await settle(page)
    },
  },
  {
    filename: 'student-16-data-export',
    description: 'Settings — account with the export of your data',
    role: 'student',
    run: async (page) => {
      await goto(page, '/settings/account')
      await dismissPasskeyPrompt(page)
      await settle(page)
    },
  },
]
