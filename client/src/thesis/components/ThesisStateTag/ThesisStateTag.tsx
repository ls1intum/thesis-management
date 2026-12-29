import type { ComponentProps } from 'react'
import { Tag } from '@tumaet/ui-react'
import { formatThesisState } from '@/core/utils/format'
import { ThesisState } from '@/thesis/requests/responses/thesis'

const SEVERITY: Record<ThesisState, ComponentProps<typeof Tag>['severity']> = {
  [ThesisState.PROPOSAL]: 'secondary',
  [ThesisState.WRITING]: 'info',
  [ThesisState.SUBMITTED]: 'warn',
  [ThesisState.ASSESSED]: 'warn',
  [ThesisState.GRADED]: 'success',
  [ThesisState.FINISHED]: 'success',
  [ThesisState.DROPPED_OUT]: 'danger',
}

export const ThesisStateTag = ({ state }: { state: ThesisState }) => (
  <Tag size='sm' severity={SEVERITY[state]}>
    {formatThesisState(state)}
  </Tag>
)
