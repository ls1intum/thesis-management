import { ProgressBar } from '@tumaet/ui-react'
import { deadlineOf, formatDaysLeft } from '@/thesis/deadline'
import type { IThesisOverview } from '@/thesis/requests/responses/thesis'
import classes from './ThesisDeadline.module.css'

/** From here on, the bar warns that the thesis has to be submitted soon. */
const SOON = 14

interface IThesisDeadlineProps {
  thesis: Pick<IThesisOverview, 'startDate' | 'endDate' | 'state'>
}

/** Time that is left until a thesis has to be submitted. */
export const ThesisDeadline = ({ thesis }: IThesisDeadlineProps) => {
  const deadline = deadlineOf(thesis)

  if (!deadline) {
    return (
      <span className={classes.muted}>{thesis.startDate ? 'No end date' : 'No dates set'}</span>
    )
  }

  const { date, daysLeft, timeUsed, running } = deadline

  if (!running) {
    // A thesis can be submitted early, then its deadline is still ahead
    return <span className={classes.muted}>{daysLeft < 0 ? `Ended ${date}` : date}</span>
  }

  return (
    <div className={classes.deadline}>
      {timeUsed !== undefined && (
        <ProgressBar
          aria-label='Time used'
          size='small'
          value={timeUsed}
          severity={daysLeft < 0 ? 'danger' : daysLeft <= SOON ? 'warn' : 'primary'}
        />
      )}
      <div className={classes.dates}>
        <span>{date}</span>{' '}
        <span className={classes.muted} data-overdue={daysLeft < 0 || undefined}>
          {formatDaysLeft(daysLeft)}
        </span>
      </div>
    </div>
  )
}
