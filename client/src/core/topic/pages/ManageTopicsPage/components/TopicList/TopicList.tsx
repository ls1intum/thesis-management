import { useEffect } from 'react'
import { EmptyState, Tag } from '@tumaet/ui-react'
import { Link, useNavigate } from 'react-router'
import { useTopicsContext } from '@/core/topic/providers/TopicsProvider/hooks'
import type { ITopicOverview } from '@/core/topic/requests/responses/topic'
import { TopicState } from '@/core/topic/requests/responses/topic'
import { ListPaginator } from '@/core/ui/ListPaginator'
import { ListTable, rowTitle } from '@/core/ui/ListTable'
import { Loading } from '@/core/ui/Loading'
import { PersonList } from '@/core/ui/PersonList'
import { Section } from '@/core/ui/Section'
import { formatDate, formatDateTime, formatThesisType } from '@/core/utils/format'
import { TopicActions } from './TopicActions'
import classes from './TopicList.module.css'

interface ITopicListProps {
  onEdit: (topicId: string) => void
}

/** Topics of the surrounding `TopicsProvider` with the actions of the people who manage them. */
export const TopicList = ({ onEdit }: ITopicListProps) => {
  const { topics, page, setPage, limit, isLoading } = useTopicsContext()
  const navigate = useNavigate()

  const lastPage = Math.max((topics?.totalPages ?? 0) - 1, 0)
  const isBehindLastPage = topics !== undefined && !isLoading && page > lastPage

  // Closing the only topic of the last page leaves that page empty
  useEffect(() => {
    if (isBehindLastPage) {
      setPage(lastPage)
    }
  }, [isBehindLastPage, lastPage, setPage])

  if (!topics) {
    return (
      <Section>
        <Loading>Loading topics</Loading>
      </Section>
    )
  }

  const content = topics.content ?? []

  if (content.length === 0) {
    return (
      <Section>
        <EmptyState
          variant='plain'
          title='No topics to show'
          description='Choose another state or create a topic.'
        />
      </Section>
    )
  }

  return (
    <Section flush>
      <ListTable
        label='Topics'
        busy={isLoading}
        rows={content}
        rowKey={({ topicId }) => topicId}
        onRowClick={({ topicId }) => void navigate(`/topics/${topicId}`)}
        columns={[
          { key: 'title', title: 'Topic', render: (topic) => <Title topic={topic} /> },
          {
            key: 'examiner',
            title: 'Examiner',
            render: (topic) => <PersonList users={topic.examiners ?? []} />,
          },
          {
            key: 'supervisors',
            title: 'Supervisors',
            render: (topic) => <PersonList users={topic.supervisors ?? []} />,
          },
          {
            key: 'created',
            title: 'Created',
            nowrap: true,
            render: (topic) => formatDateTime(topic.createdAt),
          },
          {
            key: 'actions',
            title: 'Actions',
            render: (topic) => <TopicActions topic={topic} onEdit={onEdit} />,
          },
        ]}
      />
      <ListPaginator
        label='Pages of the topic list'
        total={topics.totalElements}
        page={page}
        pageSize={limit}
        onPageChange={setPage}
      />
    </Section>
  )
}

const Title = ({ topic }: { topic: ITopicOverview }) => (
  <>
    <div className={classes.title}>
      <Link to={`/topics/${topic.topicId}`} className={rowTitle}>
        {topic.title}
      </Link>
      {topic.state === TopicState.PAUSED && (
        <Tag size='sm' severity='warn'>
          {pausedLabel(topic)}
        </Tag>
      )}
    </div>
    <div className={classes.types}>
      {topic.thesisTypes?.map((type) => formatThesisType(type)).join(', ') ?? 'Any thesis type'}
    </div>
  </>
)

const pausedLabel = (topic: ITopicOverview) =>
  topic.applicationsResumeAt
    ? `Paused, resumes ${formatDate(topic.applicationsResumeAt)}`
    : 'Paused'
