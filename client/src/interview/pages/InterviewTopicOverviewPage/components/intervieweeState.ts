import type { ComponentProps } from 'react'
import type { Tag } from '@tumaet/ui-react'
import type { IIntervieweeLightWithNextSlot } from '@/interview/requests/responses/interview'
import { InterviewState } from '@/interview/requests/responses/interview'

type Severity = ComponentProps<typeof Tag>['severity']

/** Whoever did not show up has the score 0 and can be invited again. Without a score it is -1 or missing. */
export const isAssessed = ({ score }: Pick<IIntervieweeLightWithNextSlot, 'score'>) =>
  (score ?? -1) > 0

export const getInterviewState = (
  interviewee: Pick<IIntervieweeLightWithNextSlot, 'score' | 'nextSlot' | 'lastInvited'>,
) => {
  if (isAssessed(interviewee)) return InterviewState.COMPLETED
  if (interviewee.nextSlot) return InterviewState.SCHEDULED
  if (interviewee.lastInvited) return InterviewState.INVITED
  return InterviewState.UNCONTACTED
}

export const STATE_SEVERITY: Record<InterviewState, Severity> = {
  [InterviewState.UNCONTACTED]: 'secondary',
  [InterviewState.INVITED]: 'warn',
  [InterviewState.SCHEDULED]: 'info',
  [InterviewState.COMPLETED]: 'success',
}

/** From "No show" (0) to "Excellent" (5). */
export const SCORE_SEVERITY: Severity[] = [
  'secondary',
  'danger',
  'warn',
  'info',
  'success',
  'success',
]
