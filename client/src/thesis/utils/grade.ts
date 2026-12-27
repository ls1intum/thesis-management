/**
 * Calculate a weighted grade from grade components.
 * Regular components contribute via weighted average (weights sum to 100),
 * bonus components are subtracted from the result (a positive bonus improves the grade).
 * The result is clamped to [1.0, 5.0] and rounded to 1 decimal place.
 */
export function calculateGradeFromComponents(
  components: Array<{ weight: number; isBonus: boolean; grade: number }>,
): number {
  let weightedSum = 0
  let bonusSum = 0

  for (const c of components) {
    if (c.isBonus) {
      bonusSum += c.grade
    } else {
      weightedSum += c.weight * c.grade
    }
  }

  let calculated = weightedSum / 100 - bonusSum
  calculated = Math.max(1.0, Math.min(5.0, calculated))
  return Math.round(calculated * 10) / 10
}

/** Whether a grade that somebody entered is more than 0.3 away from the calculated one. */
export function deviatesFromCalculatedGrade(grade: string, calculatedGrade: number | null) {
  const value = parseFloat(grade.replace(',', '.'))

  // 1.6 - 1.3 is a tiny bit more than 0.3 for a computer
  return calculatedGrade !== null && Math.abs(value - calculatedGrade) > 0.3 + 1e-6
}
