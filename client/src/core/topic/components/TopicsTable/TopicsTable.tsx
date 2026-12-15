import type { DataTableColumn } from 'mantine-datatable'
import { DataTable } from 'mantine-datatable'
import { formatDate, formatDateTime } from '@/core/utils/format'
import { useTopicsContext } from '@/core/topic/providers/TopicsProvider/hooks'
import type { ITopicOverview } from '@/core/topic/requests/responses/topic'
import { TopicState } from '@/core/topic/requests/responses/topic'
import { Link, useNavigate } from 'react-router'
import { Badge, Box, Stack, Text } from '@mantine/core'
import AvatarUserList from '@/core/components/AvatarUserList/AvatarUserList'
import ThesisTypeBadge from '@/app/pages/LandingPage/components/ThesisTypBadge/ThesisTypBadge'
import ResearchGroupLink from '@/core/group/components/ResearchGroupLink/ResearchGroupLink'

type TopicColumn =
  'title' | 'types' | 'supervisor' | 'examiner' | 'researchGroup' | 'state' | 'createdAt' | string

interface ITopicOverviewsTableProps {
  columns?: TopicColumn[]
  extraColumns?: Record<string, DataTableColumn<ITopicOverview>>
  noBorder?: boolean
}

const TopicsTable = (props: ITopicOverviewsTableProps) => {
  const {
    extraColumns = {},
    columns = ['title', 'types', 'examiner', 'supervisor'],
    noBorder = false,
  } = props

  const navigate = useNavigate()

  const { topics, page, setPage, limit, isLoading } = useTopicsContext()

  const getTopicColor = (state: TopicState) => {
    switch (state) {
      case TopicState.OPEN:
        return 'green'
      case TopicState.PAUSED:
        return 'blue'
      case TopicState.CLOSED:
        return 'red'
      case TopicState.DRAFT:
        return 'yellow'
      case TopicState.EXPIRED:
        return 'orange'
      default:
        return 'gray'
    }
  }

  const columnConfig: Record<TopicColumn, DataTableColumn<ITopicOverview>> = {
    state: {
      accessor: 'state',
      title: 'State',
      textAlign: 'center',
      width: 100,
      render: (topic) => (
        <Stack gap={2} align='center'>
          <Badge color={getTopicColor(topic.state)} radius='sm'>
            {topic.state}
          </Badge>
          {topic.state === TopicState.PAUSED && topic.applicationsResumeAt && (
            <Text size='xs' c='dimmed'>
              resumes {formatDate(topic.applicationsResumeAt)}
            </Text>
          )}
        </Stack>
      ),
    },
    title: {
      accessor: 'title',
      title: 'Title',
      cellsStyle: () => ({ minWidth: 200 }),
      render: (record) => (
        <Box
          component={Link}
          to={`/topics/${record.topicId}`}
          style={{ textDecoration: 'none', color: 'inherit' }}
        >
          <Box w={'100%'}>{record.title}</Box>
        </Box>
      ),
    },
    types: {
      accessor: 'thesisTypes',
      title: 'Thesis Types',
      width: 180,
      ellipsis: true,
      render: (topic) => (
        <Stack gap={2}>
          {topic.thesisTypes ? (
            topic.thesisTypes.map((type) => <ThesisTypeBadge type={type} key={type} />)
          ) : (
            <ThesisTypeBadge type='Any' key='any' />
          )}
        </Stack>
      ),
    },
    examiner: {
      accessor: 'examiner',
      title: 'Examiner',
      width: 180,
      ellipsis: true,
      render: (topic) => <AvatarUserList users={topic.examiners ?? []} />,
    },
    supervisor: {
      accessor: 'supervisor',
      title: 'Supervisor(s)',
      width: 180,
      ellipsis: true,
      render: (topic) => <AvatarUserList users={topic.supervisors ?? []} />,
    },
    researchGroup: {
      accessor: 'researchGroup.name',
      title: 'Research Group',
      width: 180,
      ellipsis: true,
      render: (topic) => (
        <ResearchGroupLink
          group={topic.researchGroup}
          style={{ whiteSpace: 'normal', wordBreak: 'break-word' }}
        />
      ),
    },
    createdAt: {
      accessor: 'createdAt',
      title: 'Created At',
      width: 150,
      ellipsis: true,
      render: (record) => formatDateTime(record.createdAt),
    },
    ...extraColumns,
  }

  return (
    <DataTable
      fetching={isLoading}
      withTableBorder={!noBorder}
      minHeight={200}
      noRecordsText='No topics to show'
      borderRadius='sm'
      verticalSpacing='md'
      striped
      highlightOnHover
      totalRecords={topics?.totalElements ?? 0}
      recordsPerPage={limit}
      page={page + 1}
      onPageChange={(x) => setPage(x - 1)}
      records={topics?.content}
      idAccessor='topicId'
      columns={columns.map((column) => columnConfig[column])}
      onRowClick={({ record }) => {
        void navigate(`/topics/${record.topicId}`)
      }}
    />
  )
}

export default TopicsTable
