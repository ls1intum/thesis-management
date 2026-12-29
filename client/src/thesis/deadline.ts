import { formatDate, pluralize } from '@/core/utils/format'
import type { IThesisOverview } from '@/thesis/requests/responses/thesis'
import { ThesisState } from '@/thesis/requests/responses/thesis'

const DAY = 24 * 3600 * 1000

export interface IDeadline {
  date: string
  /** Negative once the deadline has passed. */
  daysLeft: number
  /** Percentage of the time between start and deadline. Missing if the start is not known. */
  timeUsed?: number
  /** The thesis has not been submitted yet. */
  running: boolean
}

// Hours do not matter, and neither do days that are shorter because the clocks change
const dayNumber = (date: Date) =>
  Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY

/** Until when a thesis has to be submitted, and how much of the time has passed. */
export const deadlineOf = (
  thesis: Pick<IThesisOverview, 'startDate' | 'endDate' | 'state'>,
  now = new Date(),
): IDeadline | undefined => {
  if (!thesis.endDate) {
    return undefined
  }

  const end = new Date(thesis.endDate)
  const start = thesis.startDate ? new Date(thesis.startDate) : undefined
  const duration = start ? end.getTime() - start.getTime() : 0

  return {
    date: formatDate(end),
    daysLeft: dayNumber(end) - dayNumber(now),
    timeUsed:
      start && duration > 0
        ? Math.round(Math.min(Math.max((now.getTime() - start.getTime()) / duration, 0), 1) * 100)
        : undefined,
    running: thesis.state === ThesisState.PROPOSAL || thesis.state === ThesisState.WRITING,
  }
}

export const formatDaysLeft = (daysLeft: number) => {
  if (daysLeft === 0) {
    return 'Due today'
  }

  const days = Math.abs(daysLeft)
  return `${days} ${pluralize('day', days)} ${daysLeft > 0 ? 'left' : 'overdue'}`
}
