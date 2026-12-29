import { describe, expect, it } from 'vitest'
import { findSchemeProblem, sumWeights } from './gradingScheme'

const component = (weight: number | null, isBonus = false, name = 'Content') => ({
  name,
  weight,
  isBonus,
})

describe('sumWeights', () => {
  it('leaves out bonus components and rounding errors', () => {
    expect(
      sumWeights([component(33.3), component(33.3), component(33.4), component(5, true)]),
    ).toBe(100)
    expect(sumWeights([component(0.1), component(0.2), component(null)])).toBe(0.3)
  })
})

describe('findSchemeProblem', () => {
  it('accepts an empty scheme and weights that add up to 100%', () => {
    expect(findSchemeProblem([])).toBeUndefined()
    expect(findSchemeProblem([component(60), component(40), component(0, true)])).toBeUndefined()
  })

  it.each([
    ['a missing name', [component(100, false, ' ')], /name/],
    ['an empty weight', [component(100), component(null)], /weight above 0%/],
    ['too many decimal places', [component(99.999), component(0.001)], /decimal places/],
    ['a wrong sum', [component(60), component(30)], /add up to 90%/],
    ['only bonus components', [component(0, true)], /add up to 0%/],
  ])('refuses %s', (_, components, message) => {
    expect(findSchemeProblem(components)).toMatch(message)
  })
})
