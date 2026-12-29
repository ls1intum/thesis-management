import { describe, expect, test } from 'vitest'
import { ThesisState } from '@/thesis/requests/responses/thesis'
import { deadlineOf, formatDaysLeft } from './deadline'

const now = new Date(2026, 11, 27, 15)
const thesis = (startDate: Date | null, endDate: Date | null, state = ThesisState.WRITING) => ({
  startDate: startDate?.toISOString() ?? null,
  endDate: endDate?.toISOString() ?? null,
  state,
})

describe('The deadline of a thesis', () => {
  test('says how much time is left and used', () => {
    expect(deadlineOf(thesis(new Date(2026, 11, 17), new Date(2027, 0, 6)), now)).toEqual({
      date: '2027-01-06',
      daysLeft: 10,
      timeUsed: 53,
      running: true,
    })
  })

  test('counts days of the calendar, not hours', () => {
    expect(deadlineOf(thesis(null, new Date(2026, 11, 27, 0, 0)), now)?.daysLeft).toBe(0)
    expect(deadlineOf(thesis(null, new Date(2026, 11, 28, 0, 0)), now)?.daysLeft).toBe(1)
    expect(deadlineOf(thesis(null, new Date(2026, 11, 26, 23, 59)), now)?.daysLeft).toBe(-1)
  })

  test('has no share of time without a start, or if it is not after the start', () => {
    expect(deadlineOf(thesis(null, new Date(2027, 0, 6)), now)?.timeUsed).toBeUndefined()
    const day = new Date(2027, 0, 6)
    expect(deadlineOf(thesis(day, day), now)?.timeUsed).toBeUndefined()
  })

  test('stays within the time before the start and after the end', () => {
    expect(deadlineOf(thesis(new Date(2027, 1, 1), new Date(2027, 2, 1)), now)?.timeUsed).toBe(0)
    expect(deadlineOf(thesis(new Date(2026, 1, 1), new Date(2026, 2, 1)), now)?.timeUsed).toBe(100)
  })

  test('does not run any more once the thesis is submitted', () => {
    const end = new Date(2026, 2, 1)
    expect(deadlineOf(thesis(null, end, ThesisState.PROPOSAL), now)?.running).toBe(true)
    expect(deadlineOf(thesis(null, end, ThesisState.SUBMITTED), now)?.running).toBe(false)
    expect(deadlineOf(thesis(null, end, ThesisState.DROPPED_OUT), now)?.running).toBe(false)
  })

  test('is unknown without an end date', () => {
    expect(deadlineOf(thesis(new Date(2026, 1, 1), null), now)).toBeUndefined()
  })

  test.each([
    [155, '155 days left'],
    [1, '1 day left'],
    [0, 'Due today'],
    [-1, '1 day overdue'],
    [-3, '3 days overdue'],
  ])('%d days are "%s"', (days, text) => {
    expect(formatDaysLeft(days)).toBe(text)
  })
})
