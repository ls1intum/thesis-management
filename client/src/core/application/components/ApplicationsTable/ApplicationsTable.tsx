import type { ReactNode } from 'react'
import { EmptyState } from '@tumaet/ui-react'
import { Link, useNavigate } from 'react-router'
import { ApplicationStateTag } from '@/core/application/components/ApplicationStateTag/ApplicationStateTag'
import type { IApplicationsSort } from '@/core/application/providers/ApplicationsProvider/context'
import { useApplicationsContext } from '@/core/application/providers/ApplicationsProvider/hooks'
import type { IApplication } from '@/core/application/requests/responses/application'
import ResearchGroupLink from '@/core/group/components/ResearchGroupLink/ResearchGroupLink'
import { ListPaginator } from '@/core/ui/ListPaginator'
import type { IListColumn } from '@/core/ui/ListTable'
import { ListTable, rowTitle } from '@/core/ui/ListTable'
import { Loading } from '@/core/ui/Loading'
import { Person } from '@/core/ui/Person'
import { formatDateTime, formatThesisType } from '@/core/utils/format'

type ApplicationColumn =
  'title' | 'student' | 'state' | 'researchGroup' | 'type' | 'reviewed' | 'created'

interface IApplicationsTableProps {
  /** The first one opens the application. */
  columns: ApplicationColumn[]
  /** Page of an application. */
  linkTo?: (application: IApplication) => string
  /** Opens an application without leaving the page. */
  onOpen?: (application: IApplication) => void
  renderActions?: (application: IApplication) => ReactNode
}

const COLUMNS: Record<ApplicationColumn, IListColumn<IApplication>> = {
  title: {
    key: 'title',
    title: 'Topic',
    render: (application) => application.thesisTitle ?? application.topic?.title,
  },
  student: {
    key: 'student',
    title: 'Student',
    render: (application) => <Person user={application.user} />,
  },
  state: {
    key: 'state',
    title: 'State',
    render: (application) => <ApplicationStateTag state={application.state} />,
  },
  researchGroup: {
    key: 'researchGroup',
    title: 'Research group',
    render: (application) => <ResearchGroupLink group={application.researchGroup} />,
  },
  type: {
    key: 'type',
    title: 'Thesis type',
    render: (application) => formatThesisType(application.thesisType),
  },
  reviewed: {
    key: 'reviewedAt',
    title: 'Reviewed',
    nowrap: true,
    sortable: true,
    render: (application) => formatDateTime(application.reviewedAt),
  },
  created: {
    key: 'createdAt',
    title: 'Submitted',
    nowrap: true,
    sortable: true,
    render: (application) => formatDateTime(application.createdAt),
  },
}

/** Applications of the surrounding `ApplicationsProvider`. */
const ApplicationsTable = (props: IApplicationsTableProps) => {
  const { linkTo, onOpen, renderActions } = props

  const navigate = useNavigate()
  const { applications, isLoading, sort, setSort, page, setPage, limit } = useApplicationsContext()

  if (!applications) {
    return <Loading>Loading applications</Loading>
  }

  const content = applications.content ?? []

  if (content.length === 0) {
    return <EmptyState variant='plain' title='No applications to show' />
  }

  const [first, ...others] = props.columns.map((column) => COLUMNS[column])

  const opener: IListColumn<IApplication> = {
    ...first,
    render: (application) =>
      linkTo ? (
        <Link to={linkTo(application)} className={rowTitle}>
          {first.render(application)}
        </Link>
      ) : (
        <button type='button' className={rowTitle} onClick={() => onOpen?.(application)}>
          {first.render(application)}
        </button>
      ),
  }

  return (
    <>
      <ListTable
        label='Applications'
        rows={content}
        rowKey={({ applicationId }) => applicationId}
        columns={[
          opener,
          ...others,
          ...(renderActions ? [{ key: 'actions', title: 'Actions', render: renderActions }] : []),
        ]}
        busy={isLoading}
        sort={sort}
        onSortChange={(next) => setSort(next as IApplicationsSort)}
        onRowClick={(application) =>
          linkTo ? void navigate(linkTo(application)) : onOpen?.(application)
        }
      />
      <ListPaginator
        label='Pages of the applications'
        total={applications.totalElements}
        page={page}
        pageSize={limit}
        onPageChange={setPage}
      />
    </>
  )
}

export default ApplicationsTable
