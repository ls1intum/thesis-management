import { ThesisState } from '@/thesis/requests/responses/thesis'

/** Colors of the states in the timeline. States that follow each other are easy to tell apart. */
export const ThesisStateColor: Record<ThesisState, string> = {
  [ThesisState.PROPOSAL]: 'var(--tumaet-ui-control-border-hover-color)',
  [ThesisState.WRITING]: 'var(--tumaet-ui-primary-color)',
  [ThesisState.SUBMITTED]: 'var(--tumaet-ui-text-color)',
  [ThesisState.ASSESSED]: 'var(--tumaet-ui-state-warning)',
  [ThesisState.GRADED]: 'var(--tumaet-ui-state-success)',
  [ThesisState.FINISHED]: 'var(--tumaet-ui-muted-color)',
  [ThesisState.DROPPED_OUT]: 'var(--tumaet-ui-state-danger)',
}
