import type { Page } from '@playwright/test'
import type { Json } from './aiFixtures'

/** What the seeded theses lack, so that the pictures show pages as they look in everyday use. */

const ABSTRACT =
  '<p>Code reviews find defects early, but they take time. This thesis examines how well large language models support reviewers and where their comments mislead them.</p>'

/** The thesis has the abstract that a presentation needs. */
export const withAbstract = (thesis: Json): Json => ({ ...thesis, abstractText: ABSTRACT })

/** The change that was requested to the seeded proposal has no text in the database. */
export const withRequestedChange = (thesis: Json): Json => ({
  ...thesis,
  feedback: (thesis.feedback ?? []).map((item: Json) => ({
    ...item,
    feedback: item.feedback || 'Describe the algorithm for the test selection and add a timeline.',
  })),
})

/** The final presentation is not scheduled yet. */
export const withDraftedPresentation = (thesis: Json): Json => ({
  ...thesis,
  presentations: (thesis.presentations ?? []).map((presentation: Json) => ({
    ...presentation,
    state: 'DRAFTED',
  })),
})

const PARAGRAPHS = [
  [
    '1 Introduction',
    'Software teams rely on fast feedback. The longer developers wait for it, the more often they switch to another task and lose the context of their change. This work examines how much of that time can be saved without missing defects.',
  ],
  [
    '2 Problem',
    'Existing approaches treat every change alike. Small corrections go through the same steps as large features, although most of these steps cannot find anything new. The effort grows with every release and slows the whole team down.',
  ],
  [
    '3 Motivation',
    'Developers who get feedback within minutes correct their changes while they still remember them. Research groups benefit as well, because experiments with real projects become affordable.',
  ],
  [
    '4 Objectives',
    'The first objective is a prototype that decides which steps a change needs. The second is an evaluation with three open source projects that compares the time saved with the defects missed.',
  ],
]

/** The seeded files are empty pages. The preview shows a document with text instead. */
export async function showSampleDocument(
  page: Page,
  kind: 'Proposal' | 'Thesis',
  title: string,
): Promise<void> {
  const source = await page.context().newPage()
  await source.setContent(`
    <style>
      body { font: 11pt/1.5 Georgia, serif; }
      h1 { margin: 12mm 0 4mm; font-size: 20pt; line-height: 1.25; }
      h2 { margin: 8mm 0 2mm; font-size: 13pt; }
      p { margin: 0; text-align: justify; }
    </style>
    <p>${kind}</p>
    <h1>${title}</h1>
    ${PARAGRAPHS.map(([heading, text]) => `<h2>${heading}</h2><p>${text}</p>`).join('')}`)
  const body = await source.pdf({
    format: 'A4',
    margin: { top: '25mm', right: '25mm', bottom: '25mm', left: '25mm' },
  })
  await source.close()

  await page.route(/\/v2\/theses\/[^/]+\/(proposal|files)\/[^/?]+(\?|$)/, async (route) => {
    if (route.request().method() !== 'GET') {
      await route.continue()
      return
    }
    const response = await route.fetch()
    // The seed data has entries without a stored file. Everything else is a real problem.
    if (!response.ok() && !(await response.text()).includes('Failed to load file')) {
      await route.fulfill({ response })
      return
    }
    await route.fulfill({
      response,
      status: 200,
      contentType: 'application/pdf',
      body,
    })
  })
}
