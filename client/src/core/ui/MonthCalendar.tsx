import type { KeyboardEvent } from 'react'
import { useEffect, useRef, useState } from 'react'
import { CaretLeftIcon, CaretRightIcon } from '@phosphor-icons/react'
import { addDays, formatMonth, formatWeekday, isSameDay } from '@/core/utils/date'
import { formatDate } from '@/core/utils/format'
import { IconButton } from './IconButton'
import classes from './MonthCalendar.module.css'

export interface ICalendarDay {
  selected?: boolean
  disabled?: boolean
  /** Shows a dot below the number. */
  marked?: boolean
  /** Read out after the date, such as "2 presentations". Also a tooltip. */
  description?: string
}

interface IMonthCalendarProps {
  /** Says what the days are for. */
  label: string
  /** Called for every shown day. */
  dayProps?: (date: Date) => ICalendarDay
  onSelect: (date: Date) => void
  /** Month that is shown first. */
  defaultMonth?: Date
}

const WEEK = 7
const MOVES: Record<string, number> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: -WEEK,
  ArrowDown: WEEK,
}

const firstOf = (date: Date, months = 0) =>
  new Date(date.getFullYear(), date.getMonth() + months, 1)

/** The days of a month, from Monday to Sunday, with the days of the neighbouring months that complete the weeks. */
const weeksOf = (month: Date) => {
  const start = addDays(month, -((month.getDay() + 6) % WEEK))
  const end = firstOf(month, 1)
  const weeks: Date[][] = []
  for (let monday = start; monday < end; monday = addDays(monday, WEEK)) {
    weeks.push(Array.from({ length: WEEK }, (_, index) => addDays(monday, index)))
  }
  return weeks
}

/** Month in which days can be marked and chosen. For the value of a form, use `DateField`. */
export const MonthCalendar = (props: IMonthCalendarProps) => {
  const { label, dayProps, onSelect, defaultMonth } = props

  const [month, setMonth] = useState(() => firstOf(defaultMonth ?? new Date()))
  // Only one day can be reached with Tab, the others with the arrow keys
  const [focusDay, setFocusDay] = useState<Date>()
  const table = useRef<HTMLTableElement>(null)
  const movesFocus = useRef(false)

  const today = new Date()
  const weeks = weeksOf(month)
  const isInMonth = (date: Date) => date.getMonth() === month.getMonth()
  const tabStop =
    focusDay && isInMonth(focusDay) && focusDay.getFullYear() === month.getFullYear()
      ? focusDay
      : isInMonth(today) && today.getFullYear() === month.getFullYear()
        ? today
        : month

  useEffect(() => {
    if (movesFocus.current) {
      movesFocus.current = false
      table.current?.querySelector<HTMLElement>('button[tabindex="0"]')?.focus()
    }
  }, [focusDay])

  const onKeyDown = (event: KeyboardEvent, date: Date) => {
    const move = MOVES[event.key]
    if (move) {
      event.preventDefault()
      const next = addDays(date, move)
      movesFocus.current = true
      setFocusDay(next)
      setMonth(firstOf(next))
    }
  }

  return (
    <div role='group' aria-label={label} className={classes.calendar}>
      <div className={classes.header}>
        <IconButton
          label='Previous month'
          icon={<CaretLeftIcon />}
          onClick={() => setMonth(firstOf(month, -1))}
        />
        <strong aria-live='polite'>{formatMonth(month)}</strong>
        <IconButton
          label='Next month'
          icon={<CaretRightIcon />}
          onClick={() => setMonth(firstOf(month, 1))}
        />
      </div>
      <table ref={table} aria-label={formatMonth(month)}>
        <thead>
          <tr>
            {weeks[0].map((date) => (
              <th key={date.getDay()} scope='col' abbr={formatWeekday(date)}>
                {formatWeekday(date, 'short')}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={formatDate(week[0])}>
              {week.map((date) => {
                const { selected, disabled, marked, description } = dayProps?.(date) ?? {}
                const name = `${formatWeekday(date)}, ${formatDate(date)}`
                return (
                  <td key={formatDate(date)}>
                    <button
                      type='button'
                      className={classes.day}
                      aria-label={description ? `${name}, ${description}` : name}
                      title={description}
                      aria-pressed={selected}
                      aria-current={isSameDay(date, today) ? 'date' : undefined}
                      // Not `disabled`, so the arrow keys can pass
                      aria-disabled={disabled}
                      data-other-month={!isInMonth(date) || undefined}
                      data-marked={marked ? true : undefined}
                      tabIndex={isSameDay(date, tabStop) ? 0 : -1}
                      onKeyDown={(event) => onKeyDown(event, date)}
                      onClick={() => !disabled && onSelect(date)}
                    >
                      {date.getDate()}
                    </button>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
