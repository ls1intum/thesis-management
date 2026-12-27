import type { ComponentProps } from 'react'
import { Tag } from '@tumaet/ui-react'
import { ApplicationState } from '@/core/application/requests/responses/application'
import { formatApplicationState } from '@/core/utils/format'

const SEVERITY: Record<ApplicationState, ComponentProps<typeof Tag>['severity']> = {
  [ApplicationState.NOT_ASSESSED]: 'secondary',
  [ApplicationState.INTERVIEWING]: 'info',
  [ApplicationState.ACCEPTED]: 'success',
  [ApplicationState.REJECTED]: 'danger',
}

export const ApplicationStateTag = ({ state }: { state: ApplicationState }) => (
  <Tag size='sm' severity={SEVERITY[state]}>
    {formatApplicationState(state)}
  </Tag>
)
