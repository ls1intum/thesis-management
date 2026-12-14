import type { IApplication } from '@/core/application/requests/responses/application'
import type { DataTableColumn } from 'mantine-datatable'
import { DataTable } from 'mantine-datatable'
import { Badge, Center } from '@mantine/core'
import { formatApplicationState, formatDateTime, formatThesisType } from '@/core/utils/format'
import { useApplicationsContext } from '@/core/application/providers/ApplicationsProvider/hooks'
import type { IApplicationsSort } from '@/core/application/providers/ApplicationsProvider/context'
import { ApplicationStateColor } from '@/core/config/colors'
import AvatarUser from '@/core/components/AvatarUser/AvatarUser'
import ResearchGroupLink from '@/core/group/components/ResearchGroupLink/ResearchGroupLink'

type ApplicationColumn =
  | 'state'
  | 'user'
  | 'thesis_title'
  | 'research_group'
  | 'thesis_type'
  | 'reviewed_at'
  | 'created_at'
  | string

interface IApplicationsTableProps {
  onApplicationClick: (application: IApplication) => unknown
  columns?: ApplicationColumn[]
  extraColumns?: Record<string, DataTableColumn<IApplication>>
}

const ApplicationsTable = (props: IApplicationsTableProps) => {
  const {
    onApplicationClick,
    columns = ['state', 'thesis_title', 'thesis_type', 'user', 'created_at'],
    extraColumns = {},
  } = props

  const { applications, sort, setSort, page, setPage, limit } = useApplicationsContext()

  const columnConfig: Record<ApplicationColumn, DataTableColumn<IApplication>> = {
    state: {
      accessor: 'state',
      title: 'State',
      textAlign: 'center',
      width: 140,
      render: (application) => {
        return (
          <Center>
            <Badge color={ApplicationStateColor[application.state]}>
              {formatApplicationState(application.state)}
            </Badge>
          </Center>
        )
      },
    },
    user: {
      accessor: 'user.firstName',
      title: 'Student',
      width: 180,
      render: (application) => <AvatarUser user={application.user} />,
    },
    thesis_title: {
      accessor: 'thesisTitle',
      title: 'Topic',
      cellsStyle: () => ({ minWidth: 200 }),
      render: (application) => application.thesisTitle,
    },
    research_group: {
      accessor: 'researchGroup.name',
      title: 'Research Group',
      cellsStyle: () => ({ minWidth: 150 }),
      render: (application) => <ResearchGroupLink group={application.researchGroup} />,
    },
    thesis_type: {
      accessor: 'thesisType',
      title: 'Thesis Type',
      ellipsis: true,
      width: 150,
      render: (application) => formatThesisType(application.thesisType),
    },
    reviewed_at: {
      accessor: 'reviewedAt',
      title: 'Reviewed At',
      sortable: true,
      width: 150,
      render: (application) => formatDateTime(application.reviewedAt),
    },
    created_at: {
      accessor: 'createdAt',
      title: 'Created At',
      sortable: true,
      width: 150,
      render: (application) => formatDateTime(application.createdAt),
    },
    ...extraColumns,
  }

  return (
    <DataTable
      fetching={!applications}
      withTableBorder
      minHeight={200}
      noRecordsText='No applications to show'
      borderRadius='sm'
      verticalSpacing='md'
      striped
      highlightOnHover
      totalRecords={applications?.totalElements ?? 0}
      recordsPerPage={limit}
      page={page + 1}
      onPageChange={(x) => setPage(x - 1)}
      sortStatus={{
        direction: sort.direction,
        columnAccessor: sort.column,
      }}
      onSortStatusChange={(newSort) => {
        setSort({
          column: newSort.columnAccessor as IApplicationsSort['column'],
          direction: newSort.direction,
        })
      }}
      records={applications?.content}
      idAccessor='applicationId'
      columns={columns.map((column) => columnConfig[column])}
      onRowClick={({ record: application }) => onApplicationClick(application)}
    />
  )
}

export default ApplicationsTable
