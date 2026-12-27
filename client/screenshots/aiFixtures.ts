import type { Page } from '@playwright/test'

/**
 * Fixtures for the AI review screenshot scenes.
 *
 * The AI scenes never reach a real LLM: every AI endpoint is mocked, and the thesis the page loads
 * is rewritten on the fly so the feedback history (earlier versions, ticked-off entries,
 * follow-ups) looks the way the documentation describes it. All rewriting happens in the browser
 * route layer, so the seeded database is never modified.
 */

/** The seeded proposal of thesis 2 — the real, current upload the PDF preview renders. */
export const SEED_PROPOSAL_ID = '00000000-0000-4000-e000-000000000002'

/** An older proposal upload that exists only in the rewritten thesis, so the real one reads as v2. */
const EARLIER_PROPOSAL_ID = 'aaaaaaaa-0000-4000-9000-000000000001'

const FEEDBACK_ID = {
  bibliography: 'aaaaaaaa-0000-4000-8000-000000000001',
  objectives: 'aaaaaaaa-0000-4000-8000-000000000002',
  passiveVoice: 'aaaaaaaa-0000-4000-8000-000000000003',
  figure: 'aaaaaaaa-0000-4000-8000-000000000004',
  objectivesFollowUp: 'aaaaaaaa-0000-4000-8000-000000000005',
  passiveVoiceDeferral: 'aaaaaaaa-0000-4000-8000-000000000006',
  schedule: 'aaaaaaaa-0000-4000-8000-000000000007',
  transparency: 'aaaaaaaa-0000-4000-8000-000000000008',
}

const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString()

// The thesis payload is plain JSON; a loose record keeps the fixtures free of client imports.
export type Json = Record<string, any>

interface IFeedbackSpec {
  id: string
  text: string
  category: string
  severity: string
  versionId: string
  requestedAt: string
  completedAt?: string | null
  followsUpId?: string
  deferredToSupervisor?: boolean
}

const feedbackRow = (author: Json | undefined, spec: IFeedbackSpec): Json => ({
  feedbackId: spec.id,
  type: 'PROPOSAL',
  feedback: spec.text,
  requestedBy: author,
  requestedAt: spec.requestedAt,
  completedAt: spec.completedAt ?? null,
  category: spec.category,
  severity: spec.severity,
  generationSource: 'AI',
  documentVersionId: spec.versionId,
  followsUpId: spec.followsUpId,
  deferredToSupervisor: spec.deferredToSupervisor ?? false,
})

/** Feedback texts, shared by the student rows and the supervisor drafts so both shots agree. */
const TEXT = {
  bibliography:
    'Thin bibliography — the proposal cites three sources; the group expects at least six peer-reviewed publications. (Page 5, Bibliography)',
  objectives:
    'Objectives describe activities, not outcomes — phrase each objective as an action with a verifiable result. (Page 3, Objectives)',
  passiveVoice:
    'Passive voice in the Motivation — name who acts: "Developers wait for builds" instead of "Builds are waited for". (Page 2, Motivation)',
  figure:
    'Figure 2 is unreadable — the pipeline diagram is a low-resolution screenshot; export it as a vector graphic. (Page 4, Figure 2)',
  objectivesFollowUp:
    'Objective 2 still describes an activity — it reads "Research of caching strategies". Rephrase it as a measurable action, for example: "Evaluate three caching strategies by their effect on median build time in the reference pipeline." (Page 3, Objectives)',
  passiveVoiceDeferral:
    'Passive voice in the Motivation — the section still relies on passive constructions after earlier written feedback. Clear this up with your supervisor. (Page 2, Motivation)',
  schedule:
    'Iteration 3 has no measurable deliverable — "implement features" names no result; state what can be demonstrated at the end of the iteration. (Page 6, Schedule)',
  transparency:
    'Missing AI transparency statement — add a first-person statement naming the tools you used and what for. (Page 7)',
}

/**
 * First review of a proposal: four fresh findings against the only upload, plus the score summary
 * the student sees above the table.
 */
export function firstReviewFeedback(thesis: Json): Json {
  const author = thesis.students?.[0]
  const now = new Date().toISOString()
  const rows: IFeedbackSpec[] = [
    {
      id: FEEDBACK_ID.transparency,
      text: TEXT.transparency,
      category: 'COMPLETENESS',
      severity: 'CRITICAL',
    },
    {
      id: FEEDBACK_ID.bibliography,
      text: TEXT.bibliography,
      category: 'CITATION',
      severity: 'MAJOR',
    },
    { id: FEEDBACK_ID.objectives, text: TEXT.objectives, category: 'STRUCTURE', severity: 'MAJOR' },
    { id: FEEDBACK_ID.figure, text: TEXT.figure, category: 'FIGURES', severity: 'MINOR' },
  ].map((row) => ({ ...row, versionId: SEED_PROPOSAL_ID, requestedAt: now }))

  return {
    ...thesis,
    feedback: [
      ...(thesis.feedback ?? []).filter((item: Json) => item.type !== 'PROPOSAL'),
      ...rows.map((row) => feedbackRow(author, row)),
    ],
    aiReviewSummaries: [
      {
        type: 'PROPOSAL',
        score: 54,
        assessment: 'NEEDS_WORK',
        summary:
          'The problem statement is clear and well motivated. The proposal is missing its AI transparency statement, the bibliography is too thin for the claims it makes, and the objectives read as activities rather than verifiable outcomes.',
        documentVersionId: SEED_PROPOSAL_ID,
        updatedAt: now,
      },
    ],
  }
}

/**
 * Feedback history a second upload builds on: the student ticked off three of the first review's
 * entries and left one open. Returned without a summary — the second review writes that.
 */
export function earlierIterationThesis(thesis: Json): Json {
  const author = thesis.students?.[0]
  const current = (thesis.proposals ?? [])[0]
  const rows: IFeedbackSpec[] = [
    {
      id: FEEDBACK_ID.bibliography,
      text: TEXT.bibliography,
      category: 'CITATION',
      severity: 'MAJOR',
      completedAt: daysAgo(12),
    },
    {
      id: FEEDBACK_ID.objectives,
      text: TEXT.objectives,
      category: 'STRUCTURE',
      severity: 'MAJOR',
      completedAt: daysAgo(12),
    },
    {
      id: FEEDBACK_ID.passiveVoice,
      text: TEXT.passiveVoice,
      category: 'WRITING',
      severity: 'MINOR',
      completedAt: daysAgo(11),
    },
    { id: FEEDBACK_ID.figure, text: TEXT.figure, category: 'FIGURES', severity: 'MINOR' },
  ].map((row) => ({ ...row, versionId: EARLIER_PROPOSAL_ID, requestedAt: daysAgo(16) }))

  return {
    ...thesis,
    // Newest first: the real upload stays first, so the PDF preview still renders it.
    proposals: [
      ...(thesis.proposals ?? []),
      {
        proposalId: EARLIER_PROPOSAL_ID,
        filename: 'proposal_ci_optimization_v1.pdf',
        createdAt: daysAgo(17),
        createdBy: current?.createdBy,
        approvedAt: null,
        approvedBy: null,
      },
    ],
    feedback: [
      ...(thesis.feedback ?? []).filter((item: Json) => item.type !== 'PROPOSAL'),
      ...rows.map((row) => feedbackRow(author, row)),
    ],
    aiReviewSummaries: [],
  }
}

/** The second review's summary text, shared by the student overview and the supervisor preview. */
const SECOND_REVIEW_SUMMARY =
  'The revised proposal is noticeably stronger: the bibliography now meets the group’s requirements. Objective 2 still describes an activity, the AI transparency statement is missing, and the schedule needs a measurable deliverable for iteration 3.'

/** The findings of the second review, as the supervisor preview returns them. */
export const SECOND_REVIEW_DRAFTS: Json[] = [
  { feedback: TEXT.transparency, category: 'COMPLETENESS', severity: 'CRITICAL' },
  { feedback: TEXT.schedule, category: 'STRUCTURE', severity: 'MAJOR' },
  {
    feedback: TEXT.objectivesFollowUp,
    category: 'STRUCTURE',
    severity: 'MAJOR',
    followsUpId: FEEDBACK_ID.objectives,
  },
  {
    feedback: TEXT.passiveVoiceDeferral,
    category: 'WRITING',
    severity: 'MINOR',
    followsUpId: FEEDBACK_ID.passiveVoice,
    deferredToSupervisor: true,
  },
]

/** The supervisor preview response for the second review (shape of AIPreviewResponseDTO). */
export const SECOND_REVIEW_PREVIEW: Json = {
  assessment: 'ACCEPTABLE',
  score: 71,
  summary: SECOND_REVIEW_SUMMARY,
  drafts: SECOND_REVIEW_DRAFTS,
  resolvedFeedbackIds: [FEEDBACK_ID.bibliography],
  documentVersionId: SEED_PROPOSAL_ID,
}

/**
 * The thesis after the student ran the second review: the earlier history, plus the review's new
 * findings, its follow-up and deferral, and a summary that acknowledges the resolved entry.
 */
export function secondReviewThesis(thesis: Json): Json {
  const base = earlierIterationThesis(thesis)
  const author = thesis.students?.[0]
  const now = new Date().toISOString()
  const ids = [
    FEEDBACK_ID.transparency,
    FEEDBACK_ID.schedule,
    FEEDBACK_ID.objectivesFollowUp,
    FEEDBACK_ID.passiveVoiceDeferral,
  ]
  const added = SECOND_REVIEW_DRAFTS.map((draft, index) =>
    feedbackRow(author, {
      id: ids[index],
      text: draft.feedback,
      category: draft.category,
      severity: draft.severity,
      versionId: SEED_PROPOSAL_ID,
      requestedAt: now,
      followsUpId: draft.followsUpId,
      deferredToSupervisor: draft.deferredToSupervisor,
    }),
  )

  return {
    ...base,
    // New entries first, like the server's newest-first ordering.
    feedback: [...added, ...base.feedback],
    aiReviewSummaries: [
      {
        type: 'PROPOSAL',
        score: SECOND_REVIEW_PREVIEW.score,
        assessment: SECOND_REVIEW_PREVIEW.assessment,
        summary: SECOND_REVIEW_SUMMARY,
        documentVersionId: SEED_PROPOSAL_ID,
        resolvedFeedbackIds: SECOND_REVIEW_PREVIEW.resolvedFeedbackIds,
        updatedAt: now,
      },
    ],
  }
}

/**
 * Rewrites every GET of the given thesis with `transform`. Sub-resources (`/theses/{id}/…`) pass
 * through untouched, so PDF previews and comments keep loading from the seeded data.
 */
export async function rewriteThesis(
  page: Page,
  thesisId: string,
  transform: (thesis: Json) => Json,
): Promise<void> {
  await page.route(new RegExp(`/v2/theses/${thesisId}(\\?.*)?$`), async (route) => {
    if (route.request().method() !== 'GET') {
      await route.continue()
      return
    }
    const response = await route.fetch()
    const thesis = (await response.json()) as Json
    await route.fulfill({ response, json: transform(thesis) })
  })
}

/**
 * Answers a POST to an AI endpoint with the thesis the page last loaded, rewritten by
 * `transform`, so the "after the review" state builds on the same seeded data.
 */
export async function mockAutoReview(
  page: Page,
  thesisId: string,
  transform: (thesis: Json) => Json,
  options: { hold?: boolean } = {},
): Promise<void> {
  await page.route(/\/v2\/ai-review\/auto(\?|$)/, async (route) => {
    if (options.hold) {
      // Never answer: the progress shot is taken while the review is still running.
      return
    }
    const response = await page.request.get(
      route
        .request()
        .url()
        .replace(/\/ai-review\/auto.*$/, `/theses/${thesisId}`),
    )
    const thesis = (await response.json()) as Json
    await route.fulfill({ status: 200, json: transform(thesis) })
  })
}

/** The calls a category fan-out review makes, in the order the server reports them. */
const PROGRESS_STEPS: { stepId: string; label: string; done: boolean }[] = [
  { stepId: 'structure', label: 'Structure & Completeness', done: true },
  {
    stepId: 'problem-motivation-objectives',
    label: 'Problem, Motivation & Objectives',
    done: true,
  },
  { stepId: 'bibliography', label: 'Bibliography & Citations', done: true },
  { stepId: 'figures', label: 'Figures & Diagrams', done: true },
  { stepId: 'writing-style', label: 'Writing Style', done: true },
  { stepId: 'writing-structure', label: 'Paragraph Structure', done: false },
  { stepId: 'writing-formatting', label: 'Formatting & Terminology', done: false },
  { stepId: 'ai-transparency', label: 'AI Transparency Statement', done: true },
  { stepId: 'schedule', label: 'Schedule Quality', done: false },
  { stepId: 'earlier-feedback', label: 'Checking earlier feedback', done: true },
]

/** Encodes one STOMP frame. */
const stompFrame = (command: string, headers: Record<string, string>, body = '') =>
  `${command}\n${Object.entries(headers)
    .map(([key, value]) => `${key}:${value}`)
    .join('\n')}\n\n${body}\u0000`

/** Splits a STOMP frame into its command and headers; heart-beats (bare newlines) yield null. */
const parseStompFrame = (raw: string) => {
  const text = raw.replace(/\u0000$/, '').replace(/^\n+/, '')
  if (!text) return null
  const [head] = text.split('\n\n')
  const [command, ...headerLines] = head.split('\n')
  const headers: Record<string, string> = {}
  for (const line of headerLines) {
    const index = line.indexOf(':')
    if (index > 0) headers[line.slice(0, index)] = line.slice(index + 1)
  }
  return { command, headers }
}

/**
 * Stands in for the server's STOMP broker on the progress WebSocket and plays back a review that
 * is part-way through: most category calls finished, a few still running. The client shows this
 * as the live checklist under the button that started the review.
 */
export async function mockReviewProgress(page: Page): Promise<void> {
  await page.routeWebSocket(/\/api\/ws/, (ws) => {
    let messageId = 0
    ws.onMessage((message) => {
      const frame = parseStompFrame(typeof message === 'string' ? message : message.toString())
      if (!frame) return

      if (frame.command === 'CONNECT' || frame.command === 'STOMP') {
        ws.send(stompFrame('CONNECTED', { version: '1.2', 'heart-beat': '0,0' }))
        return
      }
      if (frame.command !== 'SUBSCRIBE') return

      const destination = frame.headers.destination
      const jobId = destination.split('/').pop() ?? ''
      const send = (event: Json) =>
        ws.send(
          stompFrame(
            'MESSAGE',
            {
              destination,
              subscription: frame.headers.id,
              'message-id': String(messageId++),
              'content-type': 'application/json',
            },
            JSON.stringify({ jobId, ...event }),
          ),
        )

      // Readiness echo first (the client waits for it before starting the review), then the
      // playback once the request is under way.
      send({ stepId: 'subscribed', status: 'SUBSCRIBED', index: 0, total: 0 })
      const total = PROGRESS_STEPS.length + 1
      setTimeout(() => {
        PROGRESS_STEPS.forEach((step, index) => {
          send({
            stepId: step.stepId,
            label: step.label,
            status: 'STARTED',
            index: index + 1,
            total,
          })
        })
        PROGRESS_STEPS.forEach((step, index) => {
          if (step.done) {
            send({ stepId: step.stepId, status: 'COMPLETED', index: index + 1, total })
          }
        })
      }, 500)
    })
  })
}

/** The structured rules a group lead sees after "Save & process" succeeds. */
export const READY_GUIDELINES: Json = {
  status: 'ready',
  rawGuidelines: `## General Expectations

A proposal is a concise document of 4–6 pages that describes the problem, the motivation, the objectives, and a preliminary schedule.

## Bibliography

* The bibliography contains at least 6 peer-reviewed publications.
* Every claim about prior work is backed by a citation.

## Objectives

* Every objective starts with an action verb and has a verifiable result.

## Schedule

* Iterations last two to four weeks and each lists a measurable deliverable.`,
  overview:
    'Proposals are concise (4–6 pages) and describe the problem, motivation, objectives, and a preliminary schedule in direct academic English.',
  categories: [
    {
      category: 'structure',
      displayName: 'Structure & Completeness',
      rules: [
        'The proposal contains the sections Abstract, Problem, Motivation, Objectives, Schedule, and Bibliography.',
        'The proposal text is 4–6 pages long, excluding bibliography.',
      ],
    },
    {
      category: 'problem-motivation-objectives',
      displayName: 'Problem, Motivation & Objectives',
      rules: [
        'Every objective starts with an action verb and has a verifiable result.',
        'The problem section names the affected actors and contains no solution.',
      ],
    },
    {
      category: 'bibliography',
      displayName: 'Bibliography & Citations',
      rules: [
        'The bibliography contains at least 6 peer-reviewed publications.',
        'Every claim about prior work is backed by a citation.',
        'Citations use the IEEE style.',
      ],
    },
    {
      category: 'figures',
      displayName: 'Figures & Diagrams',
      rules: ['Every figure is referenced in the text.'],
    },
    {
      category: 'writing-style',
      displayName: 'Writing Style',
      rules: ['Sentences use the active voice.', 'No contractions.'],
    },
    { category: 'writing-structure', displayName: 'Paragraph Structure', rules: [] },
    {
      category: 'writing-formatting',
      displayName: 'Formatting & Terminology',
      rules: ['Headings use title case.'],
    },
    {
      category: 'ai-transparency',
      displayName: 'AI Transparency Statement',
      rules: [
        'The proposal contains a first-person AI transparency statement naming each tool and its purpose.',
      ],
    },
    {
      category: 'schedule',
      displayName: 'Schedule Quality',
      rules: ['Iterations last two to four weeks and each lists a measurable deliverable.'],
    },
  ],
  processedAt: daysAgo(3),
  updatedAt: daysAgo(3),
}

/** Answers the guidelines GET for a research group with `body`. */
export async function mockGuidelines(page: Page, body: Json): Promise<void> {
  await page.route(/\/v2\/ai-review\/guidelines\/[^/]+$/, async (route) => {
    if (route.request().method() !== 'GET') {
      await route.continue()
      return
    }
    await route.fulfill({ status: 200, json: body })
  })
}
