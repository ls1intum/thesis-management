import { describe, expect, it } from 'vitest'
import { enrollmentDateToSemester, semesterToEnrollmentDate } from '@/core/utils/converter'

const daysFromNow = (days: number) => new Date(Date.now() + days * 24 * 3600 * 1000).toISOString()

describe('enrollmentDateToSemester', () => {
  it.each([undefined, null, ''])('has no semester without an enrollment date (%s)', (date) => {
    expect(enrollmentDateToSemester(date)).toBeNull()
  })

  it('counts a student who enrolled today, or whose date is slightly ahead, as first semester', () => {
    expect(enrollmentDateToSemester(daysFromNow(0))).toBe(1)
    expect(enrollmentDateToSemester(daysFromNow(1))).toBe(1)
  })

  it.each([1, 3, 8])('returns the semester a student entered (%i)', (semester) => {
    const enrolledAt = semesterToEnrollmentDate(semester)?.toISOString()

    expect(enrollmentDateToSemester(enrolledAt)).toBe(semester)
  })
})
