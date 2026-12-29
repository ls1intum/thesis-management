import { expect, test } from 'vitest'
import { ThesisState } from '@/thesis/requests/responses/thesis'
import { findStateProblems } from './stateHistory'

const { PROPOSAL, WRITING, SUBMITTED } = ThesisState

test('says which entry of the state history has no date or is too early', () => {
  const changes = (...days: Array<number | null>) =>
    [PROPOSAL, WRITING, SUBMITTED].map((state, index) => {
      const day = days[index]
      return { state, changedAt: day ? new Date(2026, 0, day) : null }
    })

  expect(findStateProblems(changes(1, 2, 3))).toEqual([undefined, undefined, undefined])
  expect(findStateProblems(changes(1, 1, 3))).toEqual([
    undefined,
    'Has to be after “Proposal”',
    undefined,
  ])
  expect(findStateProblems(changes(1, null, 3))).toEqual([
    undefined,
    'Enter a date and time',
    undefined,
  ])
})
