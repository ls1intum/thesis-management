export function semesterToEnrollmentDate(semester: string | number): Date | null {
  if (!semester) {
    return null
  }

  return new Date(Date.now() - (Number(semester) * 1000 * 3600 * 24 * 365) / 2)
}

/** The current semester of a student, starting at 1, or null when the enrollment date is unknown. */
export function enrollmentDateToSemester(enrollmentDate: string | null | undefined): number | null {
  if (!enrollmentDate) {
    return null
  }

  const date = new Date(enrollmentDate).getTime()

  return Math.max(1, Math.floor((Date.now() - date) / ((1000 * 3600 * 24 * 365) / 2)))
}
