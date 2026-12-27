export function semesterToEnrollmentDate(semester: string | number): Date | null {
  if (!semester) {
    return null
  }

  return new Date(Date.now() - (Number(semester) * 1000 * 3600 * 24 * 365) / 2)
}

export function enrollmentDateToSemester(enrollmentDate: string): number {
  if (!enrollmentDate) {
    return 0
  }

  const date = new Date(enrollmentDate).getTime()

  // Somebody who enrolls soon has not studied yet
  return Math.max(0, Math.floor((Date.now() - date) / ((1000 * 3600 * 24 * 365) / 2)))
}
