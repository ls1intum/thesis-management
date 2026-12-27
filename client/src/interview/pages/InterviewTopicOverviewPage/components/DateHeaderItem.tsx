import { formatWeekday } from '@/core/utils/date'
import { formatDate } from '@/core/utils/format'
import { parseDay } from './day'
import classes from './DateHeaderItem.module.css'

interface IDateHeaderItemProps {
  /** Day such as `2026-12-27`. */
  date: string
  size?: 'md' | 'lg'
  disabled?: boolean
}

/** Heading above the slots of a day. */
export const DateHeaderItem = ({ date, size = 'md', disabled = false }: IDateHeaderItemProps) => {
  const day = parseDay(date)

  return (
    <h3 className={classes.date} data-size={size} data-disabled={disabled || undefined}>
      <span className={classes.weekday}>{formatWeekday(day)} </span>
      {formatDate(day)}
    </h3>
  )
}
