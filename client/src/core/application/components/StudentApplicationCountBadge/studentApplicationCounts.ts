import type { IApplication } from '@/core/application/requests/responses/application'
import { ApplicationState } from '@/core/application/requests/responses/application'

export type StudentApplicationCounts = NonNullable<IApplication['studentApplicationCounts']>

// Order in which the states are listed in the breakdown.
export const STUDENT_APPLICATION_COUNT_STATES: ApplicationState[] = [
  ApplicationState.NOT_ASSESSED,
  ApplicationState.INTERVIEWING,
  ApplicationState.ACCEPTED,
  ApplicationState.REJECTED,
]

export function getTotalApplicationCount(counts: StudentApplicationCounts): number {
  return STUDENT_APPLICATION_COUNT_STATES.reduce((sum, state) => sum + (counts[state] ?? 0), 0)
}

/**
 * Moves one application from one state to another, for state changes the client applies without
 * fetching the application again. Returns the counts unchanged if they are missing or the state is the same.
 */
export function moveApplicationCount(
  counts: IApplication['studentApplicationCounts'],
  from: ApplicationState,
  to: ApplicationState,
): IApplication['studentApplicationCounts'] {
  if (!counts || from === to) {
    return counts
  }

  return {
    ...counts,
    [from]: Math.max((counts[from] ?? 0) - 1, 0),
    [to]: (counts[to] ?? 0) + 1,
  }
}
