import { expect, it } from 'vitest'
import { formatAge } from './formatAge'

it.each([
  ['2026-12-27T00:30:00', 'Today'],
  // Less than a day ago, but on another date
  ['2026-12-26T23:00:00', 'Yesterday'],
  ['2026-12-14T12:00:00', '13 days ago'],
  ['2026-12-13T12:00:00', '2 weeks ago'],
  ['2026-10-20T12:00:00', '2 months ago'],
  ['2024-01-20T12:00:00', '2 years ago'],
])('formats %s as "%s"', (date, age) => {
  expect(formatAge(date, new Date('2026-12-27T08:00:00'))).toBe(age)
})
