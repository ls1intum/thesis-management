import { describe, expect, test } from 'vitest'
import type { IGradeComponent } from '@/thesis/pages/ThesisPage/components/ThesisAssessmentSection/components/ReplaceAssessmentModal/gradeComponents'
import {
  areComponentsValid,
  calculateGrade,
} from '@/thesis/pages/ThesisPage/components/ThesisAssessmentSection/components/ReplaceAssessmentModal/gradeComponents'
import { deviatesFromCalculatedGrade } from '@/thesis/utils/grade'

const component = (changes: Partial<IGradeComponent>): IGradeComponent => ({
  key: 'key',
  name: 'Part',
  weight: 0,
  isBonus: false,
  grade: null,
  ...changes,
})

describe('grade components', () => {
  test('weigh the grades and subtract the bonus', () => {
    const components = [
      component({ weight: 70, grade: 2 }),
      component({ weight: 30, grade: 1 }),
      component({ isBonus: true, grade: 0.3 }),
    ]

    expect(areComponentsValid(components)).toBe(true)
    expect(calculateGrade(components)).toBe(1.4)
  })

  test('need a grade, except for a bonus and parts without a weight', () => {
    const optional = [component({ isBonus: true }), component({ weight: 0 })]

    expect(calculateGrade([component({ weight: 100, grade: 1.3 }), ...optional])).toBe(1.3)
    expect(calculateGrade([component({ weight: 100 }), ...optional])).toBeNull()
  })

  test('need names and weights that add up to 100', () => {
    expect(areComponentsValid([])).toBe(true)
    expect(areComponentsValid([component({ weight: 90, grade: 1 })])).toBe(false)
    expect(areComponentsValid([component({ weight: 100, grade: 1, name: ' ' })])).toBe(false)
  })
})

test('a grade deviates if it is more than 0.3 away', () => {
  expect(deviatesFromCalculatedGrade('1.6', 1.3)).toBe(false)
  expect(deviatesFromCalculatedGrade('1,7', 1.3)).toBe(true)
  expect(deviatesFromCalculatedGrade('passed', 1.3)).toBe(false)
  expect(deviatesFromCalculatedGrade('5.0', null)).toBe(false)
})
