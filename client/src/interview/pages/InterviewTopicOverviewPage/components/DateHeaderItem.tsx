import { formatWeekday } from '@/core/utils/date'
import { formatDate } from '@/core/utils/format'
import { parseDay } from './day'
import classes from './DateHeaderItem.module.css'

interface IDateHeaderItemProps {
  /** Day such as `2026-12-27`. */
  date: string
}

/** Heading above the slots of a day. */
export const DateHeaderItem = ({ date }: IDateHeaderItemProps) => {
  const day = parseDay(date)

  return (
    <h3 className={classes.date}>
      <span className={classes.weekday}>{formatWeekday(day)} </span>
      {formatDate(day)}
    </h3>
  )
}
