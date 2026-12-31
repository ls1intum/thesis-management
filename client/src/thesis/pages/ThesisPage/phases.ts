import { hasPresentations } from '@/core/hooks/group-features'
import { formatDate, formatPresentationType } from '@/core/utils/format'
import type { IThesis } from '@/thesis/requests/responses/thesis'
import { ThesisState } from '@/thesis/requests/responses/thesis'
import {
  canCreatePresentation,
  checkMinimumThesisState,
  isThesisClosed,
} from '@/thesis/utils/thesis'

const LABELS = {
  proposal: 'Proposal',
  thesis: 'Thesis',
  presentation: 'Presentation',
  assessment: 'Assessment',
  grade: 'Grade',
}

export type PhaseKey = keyof typeof LABELS

export interface IPhase {
  key: PhaseKey
  label: string
  /** `open` is a phase that has not started, or that ended without a result. */
  status: 'done' | 'current' | 'open'
  /** The most important date, or what is missing. */
  detail: string
}

interface IAccess {
  student: boolean
  supervisor: boolean
}

const phase = (key: PhaseKey, status: IPhase['status'], detail: string): IPhase => ({
  key,
  label: LABELS[key],
  status,
  detail,
})

/** Such as "Submitted 2026-12-27", without a date if it is not known. */
const withDate = (text: string, date: string | null | undefined) =>
  `${text} ${formatDate(date)}`.trim()

export const reachedAt = (thesis: IThesis, state: ThesisState) =>
  (thesis.states ?? []).find((change) => change.state === state)?.startedAt

const proposalPhase = (thesis: IThesis) => {
  const [latest] = thesis.proposals ?? []
  const uploaded = latest ? withDate('Uploaded', latest.createdAt) : 'Not uploaded yet'

  if (thesis.state === ThesisState.PROPOSAL) {
    return phase('proposal', 'current', uploaded)
  }
  if (!checkMinimumThesisState(thesis, ThesisState.WRITING)) {
    return phase('proposal', 'open', uploaded)
  }

  const approvedAt = (thesis.proposals ?? []).find((proposal) => proposal.approvedAt)?.approvedAt
  return phase(
    'proposal',
    'done',
    withDate('Accepted', approvedAt ?? reachedAt(thesis, ThesisState.WRITING)),
  )
}

const thesisPhase = (thesis: IThesis) => {
  if (thesis.state === ThesisState.WRITING) {
    return phase(
      'thesis',
      'current',
      thesis.endDate ? withDate('Due', thesis.endDate) : 'No deadline',
    )
  }
  return checkMinimumThesisState(thesis, ThesisState.SUBMITTED)
    ? phase('thesis', 'done', withDate('Submitted', reachedAt(thesis, ThesisState.SUBMITTED)))
    : phase('thesis', 'open', 'Not submitted')
}

/** Presentations take place while other phases are running, so this is never the current phase. */
const presentationPhase = (thesis: IThesis, now: Date) => {
  const presentations = [...(thesis.presentations ?? [])].sort(
    (a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime(),
  )
  const next = presentations.find(({ scheduledAt }) => new Date(scheduledAt) >= now)
  const shown = next ?? presentations.at(-1)

  if (!shown) {
    return phase('presentation', 'open', 'Not scheduled yet')
  }

  const isDraft = shown.state === 'DRAFTED'
  const isDone =
    !next && (thesis.state === ThesisState.FINISHED || (shown.type === 'FINAL' && !isDraft))
  const detail = withDate(formatPresentationType(shown.type), shown.scheduledAt)

  return phase('presentation', isDone ? 'done' : 'open', isDraft ? `${detail}, draft` : detail)
}

// The server keeps the assessment and the grade when a thesis goes back to an earlier state, and the grade
// when the assessment changes. They are shown then, so the bar must not say that they are missing.

const assessmentPhase = (thesis: IThesis) => {
  if (checkMinimumThesisState(thesis, ThesisState.ASSESSED)) {
    return phase(
      'assessment',
      'done',
      withDate('Assessed', reachedAt(thesis, ThesisState.ASSESSED)),
    )
  }
  return phase(
    'assessment',
    thesis.state === ThesisState.SUBMITTED ? 'current' : 'open',
    thesis.assessment ? 'Assessment added' : 'Not assessed yet',
  )
}

const gradePhase = (thesis: IThesis) => {
  if (thesis.state === ThesisState.ASSESSED) {
    return phase('grade', 'current', thesis.grade ? 'Grade added' : 'Not graded yet')
  }
  const gradedAt = reachedAt(thesis, ThesisState.GRADED)
  return gradedAt || thesis.state === ThesisState.FINISHED
    ? phase('grade', 'done', withDate('Graded', gradedAt))
    : phase('grade', 'open', thesis.grade ? 'Grade added' : 'Not graded')
}

/** The phases this person may open, in their order. */
export const phasesOf = (thesis: IThesis, access: IAccess, now = new Date()): IPhase[] => {
  const reached = (state: ThesisState) => checkMinimumThesisState(thesis, state)

  // A thesis can skip the proposal: then there is nothing to see once it is in a later state
  const hasProposal =
    reached(ThesisState.PROPOSAL) &&
    (thesis.state === ThesisState.PROPOSAL || (thesis.proposals ?? []).length > 0)
  const hasPresentation =
    hasPresentations(thesis.researchGroup) &&
    reached(ThesisState.WRITING) &&
    ((thesis.presentations ?? []).length > 0 || canCreatePresentation(thesis, access))

  return [
    ...(hasProposal ? [proposalPhase(thesis)] : []),
    ...(reached(ThesisState.WRITING) ? [thesisPhase(thesis)] : []),
    ...(hasPresentation ? [presentationPhase(thesis, now)] : []),
    ...(access.supervisor && reached(ThesisState.SUBMITTED) ? [assessmentPhase(thesis)] : []),
    ...(access.student && reached(ThesisState.ASSESSED) ? [gradePhase(thesis)] : []),
  ]
}

/** The phases that follow later. There is nothing to open yet, they only say what is still to come. */
export const upcomingPhasesOf = (thesis: IThesis, access: IAccess): IPhase[] => {
  if (isThesisClosed(thesis)) {
    return []
  }

  const isAhead = (state: ThesisState) => !checkMinimumThesisState(thesis, state)

  return [
    ...(isAhead(ThesisState.WRITING) ? [phase('thesis', 'open', 'After the proposal')] : []),
    ...(hasPresentations(thesis.researchGroup) && access.student && isAhead(ThesisState.WRITING)
      ? [phase('presentation', 'open', 'After the proposal')]
      : []),
    ...(access.supervisor && isAhead(ThesisState.SUBMITTED)
      ? [phase('assessment', 'open', 'After submission')]
      : []),
    ...(access.student && isAhead(ThesisState.ASSESSED)
      ? [phase('grade', 'open', 'After assessment')]
      : []),
  ]
}

/**
 * The phase to show first. If the current one is not for this person, such as the assessment for a
 * student, it is the last one before it.
 */
export const currentPhase = (phases: readonly IPhase[]): IPhase | undefined =>
  phases.find(({ status }) => status === 'current') ??
  phases.findLast(({ key }) => key !== 'presentation')
