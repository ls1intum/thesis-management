import type { Locator, Page } from '@playwright/test'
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
import {
  earlierIterationThesis,
  mockGuidelines,
  READY_GUIDELINES,
  rewriteThesis,
  SECOND_REVIEW_PREVIEW,
} from '../aiFixtures'
import { showSampleDocument, withDraftedPresentation, withRequestedChange } from '../pageFixtures'

/**
 * Seed thesis IDs used by staff scenes. See
 * server/src/main/resources/db/changelog/manual/seed_dev_test_data.sql for
 * the full list; both theses below have `examiner` assigned as Examiner.
 */
const SEED_THESIS_WRITING = '00000000-0000-4000-d000-000000000001'
const SEED_THESIS_PROPOSAL = '00000000-0000-4000-d000-000000000002'
const THESIS_PROPOSAL_TITLE = 'CI Pipeline Optimization Through Intelligent Test Selection'
const SEED_THESIS_ASSESSED = '00000000-0000-4000-d000-000000000003' // examiner2 assigned
const SEED_THESIS_FINISHED = '00000000-0000-4000-d000-000000000004' // examiner assigned; has final grade

const SEED_INTERVIEW_PROCESS = '00000000-0000-4000-e600-000000000001' // topic 3, active
const SEED_INTERVIEWEE = '00000000-0000-4000-e700-000000000005' // student3, assessed

const SEED_RESEARCH_GROUP_ASE = '00000000-0000-4000-a000-000000000001'

/** Shorthand a supervisor might jot down while reading a proposal, for the note import shots. */
const READING_NOTES = `p. 4 fig 2 unreadable, and Smith 2021 discussed but not cited
obj 2 still an activity
sched it3 - no deliverable?
motivation: lots of passive`

/** What the note import returns for READING_NOTES (shape of ImportedNotesDTO.entries). */
const IMPORTED_ENTRIES = [
  { feedback: 'Figure 2 on page 4 is unreadable.', category: 'FIGURES', severity: 'MINOR' },
  {
    feedback: 'Smith (2021) is discussed on page 4 but not cited.',
    category: 'CITATION',
    severity: 'MAJOR',
  },
  {
    feedback: 'Objective 2 still describes an activity instead of a verifiable outcome.',
    category: 'STRUCTURE',
    severity: 'MAJOR',
  },
  { feedback: 'Iteration 3 of the schedule names no deliverable.', category: 'STRUCTURE' },
  {
    feedback: 'The Motivation relies heavily on the passive voice.',
    category: 'WRITING',
    severity: 'MINOR',
  },
]

/** Opens the dialog to request changes to the proposal of the seeded thesis. */
async function openRequestChangesDialog(page: Page): Promise<Locator> {
  await gotoPhase(page, SEED_THESIS_PROPOSAL, 'proposal')
  await page.getByRole('button', { name: 'Request changes' }).click()
  const dialog = page.getByRole('dialog')
  await expectVisible(dialog)
  return dialog
}

/** Opens the settings of the research group and returns the AI review guidelines. */
async function openGuidelinesCard(page: Page): Promise<Locator> {
  await goto(page, `/research-groups/${SEED_RESEARCH_GROUP_ASE}`)
  await dismissPasskeyPrompt(page)
  const card = section(page, 'AI review guidelines')
  await expectVisible(card)
  return card
}

/**
 * We capture most staff scenes as the `examiner` user because they see the
 * superset of features (dashboard + final grade + everything a supervisor
 * sees). Individual scenes may override the role if a screenshot must depict
 * a strictly supervisor-only or examiner-only view.
 */
export const staffScenes: Scene[] = [
  {
    filename: 'staff-01-dashboard',
    description: 'Dashboard of an examiner — tasks and theses',
    role: 'examiner',
    run: async (page) => {
      await goto(page, '/dashboard')
      await dismissPasskeyPrompt(page)
      await expectVisible(section(page, 'Waiting for you'))
      await settle(page)
    },
  },
  {
    filename: 'staff-02-topic-create',
    description: '"Create topic" dialog with an empty form',
    role: 'examiner',
    run: async (page) => {
      await goto(page, '/topics')
      await page.getByRole('button', { name: 'Create topic', exact: true }).click()
      await expectVisible(page.getByRole('dialog'))
      await settle(page)
    },
  },
  {
    filename: 'staff-03-topics-list',
    description: 'Topics with their state filter',
    role: 'examiner',
    run: async (page) => {
      await goto(page, '/topics')
      await dismissPasskeyPrompt(page)
      await expectVisible(page.getByRole('table'))
      await settle(page)
    },
  },
  {
    filename: 'staff-04-application-review',
    description: 'Review of applications — list and the opened application',
    role: 'examiner',
    run: async (page) => {
      await goto(page, '/applications')
      await dismissPasskeyPrompt(page)
      await page.getByRole('list', { name: 'Applications' }).getByRole('button').first().click()
      await expectVisible(page.getByRole('button', { name: 'Accept…', exact: true }))
      await settle(page)
    },
  },
  {
    filename: 'staff-05-interview-new',
    description: 'Dialog for a new interview process',
    role: 'examiner',
    run: async (page) => {
      await goto(page, '/interviews')
      await dismissPasskeyPrompt(page)
      await page.getByRole('button', { name: 'New interview process' }).click()
      await expectVisible(page.getByRole('dialog'))
      await settle(page)
    },
  },
  {
    filename: 'staff-06-interview-process',
    description: 'Interview process — applicants and slots',
    role: 'examiner2',
    fullPage: true,
    run: async (page) => {
      // The seeded process for topic 3 (anomaly detection), which examiner2 owns
      await goto(page, `/interviews/${SEED_INTERVIEW_PROCESS}`)
      await dismissPasskeyPrompt(page)
      await expectVisible(page.getByRole('heading', { level: 1 }))
      await settle(page)
    },
  },
  {
    filename: 'staff-07-interview-assessment',
    description: 'Assessment of an interviewee — score and notes',
    role: 'examiner2',
    run: async (page) => {
      await goto(page, `/interviews/${SEED_INTERVIEW_PROCESS}/interviewee/${SEED_INTERVIEWEE}`)
      await dismissPasskeyPrompt(page)
      await expectVisible(page.getByRole('radio').first())
      await settle(page)
    },
  },
  {
    filename: 'staff-08-thesis-config',
    description: 'Configuration of a thesis',
    role: 'examiner',
    fullPage: true,
    run: async (page) => {
      await goto(page, `/theses/${SEED_THESIS_WRITING}/configuration`)
      await dismissPasskeyPrompt(page)
      await expectVisible(page.getByRole('heading', { level: 1 }))
      await settle(page)
    },
  },
  {
    filename: 'staff-09-proposal',
    description: 'Proposal phase with the buttons to request changes and to accept',
    role: 'examiner',
    fullPage: true,
    run: async (page) => {
      await rewriteThesis(page, SEED_THESIS_PROPOSAL, withRequestedChange)
      await showSampleDocument(page, 'Proposal', THESIS_PROPOSAL_TITLE)
      await gotoPhase(page, SEED_THESIS_PROPOSAL, 'proposal')
      await expectVisible(page.getByRole('button', { name: 'Request changes' }))
      await settle(page)
    },
  },
  {
    filename: 'staff-10-presentation-approval',
    description: 'Presentation phase with a drafted presentation',
    role: 'examiner2',
    run: async (page) => {
      await rewriteThesis(page, SEED_THESIS_ASSESSED, withDraftedPresentation)
      await gotoPhase(page, SEED_THESIS_ASSESSED, 'presentation')
      await expectVisible(page.getByRole('main').getByText('Draft').first())
      await settle(page)
    },
  },
  {
    filename: 'staff-11-assessment',
    description: 'Assessment phase — summary, strengths, weaknesses and suggested grade',
    role: 'examiner2',
    fullPage: true,
    run: async (page) => {
      await gotoPhase(page, SEED_THESIS_ASSESSED, 'assessment')
      await expectVisible(page.getByText('Summary').first())
      await settle(page)
    },
  },
  {
    filename: 'staff-12-final-grade',
    description: 'Grade phase of a finished thesis',
    role: 'examiner',
    run: async (page) => {
      await gotoPhase(page, SEED_THESIS_FINISHED, 'grade')
      await expectVisible(section(page, 'Final grade'))
      await settle(page)
    },
  },
  {
    filename: 'staff-13-overview-gantt',
    description: 'Theses of a group as a timeline',
    role: 'examiner',
    run: async (page) => {
      await goto(page, '/overview')
      await dismissPasskeyPrompt(page)
      await expectVisible(page.getByRole('heading', { level: 1 }))
      await settle(page)
    },
  },
  {
    filename: 'staff-14-presentations-overview',
    description: 'Presentations by day with the calendar',
    // The only public presentation of the seeded data is in this examiner's group
    role: 'examiner2',
    run: async (page) => {
      await goto(page, '/presentations')
      await dismissPasskeyPrompt(page)
      await expectVisible(page.getByRole('heading', { level: 1 }))
      await settle(page)
    },
  },
  {
    filename: 'staff-15-feedback',
    description: 'Feedback on a proposal (staff view)',
    role: 'examiner',
    run: async (page) => {
      await rewriteThesis(page, SEED_THESIS_PROPOSAL, withRequestedChange)
      await gotoPhase(page, SEED_THESIS_PROPOSAL, 'proposal')
      await expectVisible(section(page, 'Feedback'))
      await settle(page)
      return section(page, 'Feedback')
    },
  },
  {
    filename: 'staff-16-notifications',
    description: 'Settings — notifications of staff',
    role: 'examiner',
    fullPage: true,
    run: async (page) => {
      await goto(page, '/settings/notifications')
      await dismissPasskeyPrompt(page)
      await expectVisible(page.getByRole('heading', { level: 1 }))
      await settle(page)
    },
  },
  {
    filename: 'staff-18-request-changes-dialog',
    description: 'Dialog to request changes with one empty entry',
    role: 'supervisor',
    run: async (page) => {
      await rewriteThesis(page, SEED_THESIS_PROPOSAL, withRequestedChange)
      await showSampleDocument(page, 'Proposal', THESIS_PROPOSAL_TITLE)
      const dialog = await openRequestChangesDialog(page)
      await expectVisible(dialog.getByRole('textbox', { name: 'What should change?' }).first())
      await settle(page)
    },
  },
  {
    filename: 'staff-19-request-changes-ai-drafts',
    // Tall enough that the element fits without scrolling, so nothing sticky overlaps it.
    viewport: { width: 1440, height: 2600 },
    description:
      'Dialog to request changes after "Generate with AI" on a second proposal version — score, resolved entry, editable drafts incl. follow-up and deferral',
    role: 'supervisor',
    run: async (page) => {
      // The thesis carries the first review's history so the drafts can follow up on it; the
      // preview itself is mocked so the shot never depends on a reachable LLM.
      await rewriteThesis(page, SEED_THESIS_PROPOSAL, earlierIterationThesis)
      await page.route(/\/v2\/ai-review\/preview(\?|$)/, async (route) => {
        await route.fulfill({ status: 200, json: SECOND_REVIEW_PREVIEW })
      })

      const dialog = await openRequestChangesDialog(page)
      await dialog.getByRole('button', { name: 'Generate with AI' }).click()
      await expectVisible(dialog.getByText('Resolved since the last review'))
      await settle(page)
      return dialog
    },
  },
  {
    filename: 'staff-20-import-notes',
    // Tall enough that the element fits without scrolling, so nothing sticky overlaps it.
    viewport: { width: 1440, height: 1400 },
    description:
      'Dialog to request changes — "Import notes" with shorthand reading notes pasted in',
    role: 'supervisor',
    run: async (page) => {
      await rewriteThesis(page, SEED_THESIS_PROPOSAL, earlierIterationThesis)
      const dialog = await openRequestChangesDialog(page)
      await dialog.getByRole('button', { name: 'Import notes' }).click()
      await dialog.getByLabel('Your notes').fill(READING_NOTES)
      await settle(page)
      return dialog
    },
  },
  {
    filename: 'staff-21-import-notes-result',
    // Tall enough that the element fits without scrolling, so nothing sticky overlaps it.
    viewport: { width: 1440, height: 2400 },
    description: 'Dialog to request changes after importing notes — one classified entry per issue',
    role: 'supervisor',
    run: async (page) => {
      await rewriteThesis(page, SEED_THESIS_PROPOSAL, earlierIterationThesis)
      await page.route(/\/v2\/ai-review\/import-notes(\?|$)/, async (route) => {
        await route.fulfill({ status: 200, json: { entries: IMPORTED_ENTRIES } })
      })

      const dialog = await openRequestChangesDialog(page)
      await dialog.getByRole('button', { name: 'Import notes' }).click()
      await dialog.getByLabel('Your notes').fill(READING_NOTES)
      await dialog.getByRole('button', { name: 'Import', exact: true }).click()
      await expectVisible(dialog.getByText('Entry 5'))
      // The "Added 5 entries" message would sit on top of the dialog's corner
      await hideMessages(page)
      await settle(page)
      return dialog
    },
  },
  {
    filename: 'staff-22-ai-guidelines-setup',
    // Tall enough that the element fits without scrolling, so nothing sticky overlaps it.
    viewport: { width: 1440, height: 3200 },
    description: 'AI review guidelines before any are saved — feature off, text pasted',
    role: 'admin',
    run: async (page) => {
      await mockGuidelines(page, {})
      const card = await openGuidelinesCard(page)
      await card.getByLabel('Guidelines').fill(READY_GUIDELINES.rawGuidelines)
      await settle(page)
      return card
    },
  },
  {
    filename: 'staff-23-ai-guidelines-ready',
    // Tall enough that the element fits without scrolling, so nothing sticky overlaps it.
    viewport: { width: 1440, height: 3200 },
    description:
      'AI review guidelines after processing — active, with rules per category to refine',
    role: 'admin',
    run: async (page) => {
      await mockGuidelines(page, READY_GUIDELINES)
      const card = await openGuidelinesCard(page)
      await card.getByRole('tab', { name: /Bibliography & Citations/ }).click()
      await settle(page)
      return card
    },
  },
  {
    filename: 'staff-17-group-settings',
    description: 'Settings of a research group',
    role: 'admin',
    run: async (page) => {
      await goto(page, `/research-groups/${SEED_RESEARCH_GROUP_ASE}`)
      await dismissPasskeyPrompt(page)
      await expectVisible(page.getByRole('tab', { name: 'Members' }))
      await settle(page)
    },
  },
]
