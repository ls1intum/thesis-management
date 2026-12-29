import { formatThesisState } from '@/core/utils/format'
import type { ThesisState } from '@/thesis/requests/responses/thesis'

export interface IStateChange {
  state: ThesisState
  changedAt: Date | null
}

/** What is wrong with each entry of the history. All entries need a date, in the order of the states. */
export const findStateProblems = (states: readonly IStateChange[]) =>
  states.map(({ changedAt }, index) => {
    if (!changedAt) {
      return 'Enter a date and time'
    }
    const previous = states[index - 1]
    return previous?.changedAt && changedAt <= previous.changedAt
      ? `Has to be after “${formatThesisState(previous.state)}”`
      : undefined
  })
