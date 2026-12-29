import { useEffect, useState } from 'react'
import { EmptyState } from '@tumaet/ui-react'
import { Link } from 'react-router'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import type { PaginationResponse } from '@/core/requests/responses/pagination'
import { ListPaginator } from '@/core/ui/ListPaginator'
import type { IListColumn } from '@/core/ui/ListTable'
import { ListTable, rowTitle } from '@/core/ui/ListTable'
import { Loading } from '@/core/ui/Loading'
import { LoadingFailed } from '@/core/ui/LoadingFailed'
import { PersonList } from '@/core/ui/PersonList'
import { formatDateTime, formatPresentationState } from '@/core/utils/format'
import { showSimpleError } from '@/core/utils/notification'
import type { IPublishedPresentation } from '@/thesis/requests/responses/thesis'

const LIMIT = 10

const COLUMNS: Array<IListColumn<IPublishedPresentation>> = [
  {
    key: 'scheduledAt',
    title: 'Date',
    nowrap: true,
    render: ({ presentationId, scheduledAt }) => (
      // In a new tab, because what was typed in the dialog would be lost
      <Link
        to={`/presentations/${presentationId}`}
        target='_blank'
        rel='noopener noreferrer'
        className={rowTitle}
      >
        {formatDateTime(scheduledAt)}
      </Link>
    ),
  },
  {
    key: 'students',
    title: 'Student',
    render: ({ thesis }) => <PersonList users={thesis.students ?? []} />,
  },
  {
    key: 'location',
    title: 'Location',
    render: ({ location }) => (location?.trim() ? location : 'Online'),
  },
  { key: 'state', title: 'State', render: ({ state }) => formatPresentationState(state) },
]

/** Public presentations from today on, to find a date that does not collide with them. */
export const PlannedPresentations = () => {
  const [presentations, setPresentations] = useState<
    PaginationResponse<IPublishedPresentation> | 'failed'
  >()
  const [page, setPage] = useState(0)
  const [attempts, setAttempts] = useState(0)

  useEffect(
    () =>
      doRequest<PaginationResponse<IPublishedPresentation>>(
        '/v2/published-presentations',
        {
          method: 'GET',
          requiresAuth: false,
          params: { page, limit: LIMIT, includeDrafts: true },
        },
        (res) => {
          if (res.ok) {
            setPresentations(res.data)
          } else {
            setPresentations('failed')
            showSimpleError(getApiResponseErrorMessage(res))
          }
        },
      ),
    [page, attempts],
  )

  if (!presentations) {
    return <Loading>Loading presentations</Loading>
  }

  if (presentations === 'failed') {
    return (
      <LoadingFailed
        title='The presentations could not be loaded'
        headingLevel={3}
        onRetry={() => {
          setPresentations(undefined)
          setAttempts((count) => count + 1)
        }}
      />
    )
  }

  const rows = presentations.content ?? []

  if (rows.length === 0) {
    return <EmptyState variant='plain' headingLevel={3} title='No presentations planned' />
  }

  return (
    <div>
      <ListTable
        label='Planned presentations'
        rows={rows}
        rowKey={({ presentationId }) => presentationId}
        columns={COLUMNS}
      />
      <ListPaginator
        hideSingleTotal
        label='Pages of the planned presentations'
        total={presentations.totalElements}
        page={page}
        pageSize={LIMIT}
        onPageChange={setPage}
      />
    </div>
  )
}
