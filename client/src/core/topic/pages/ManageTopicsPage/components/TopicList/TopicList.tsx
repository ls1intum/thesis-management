import { useEffect } from 'react'
import { EmptyState, Paginator, ProgressSpinner, Table, Tag } from '@tumaet/ui-react'
import { Link } from 'react-router'
import { useTopicsContext } from '@/core/topic/providers/TopicsProvider/hooks'
import type { ITopicOverview } from '@/core/topic/requests/responses/topic'
import { TopicState } from '@/core/topic/requests/responses/topic'
import { PersonList } from '@/core/ui/PersonList'
import { Section } from '@/core/ui/Section'
import { formatDate, formatThesisType } from '@/core/utils/format'
import { TopicActions } from './TopicActions'
import classes from './TopicList.module.css'

interface ITopicListProps {
  onEdit: (topicId: string) => void
}

/** Topics of the surrounding `TopicsProvider` with the actions of the people who manage them. */
export const TopicList = ({ onEdit }: ITopicListProps) => {
  const { topics, page, setPage, limit, isLoading } = useTopicsContext()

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
        <div role='status' className={classes.loading}>
          <ProgressSpinner aria-hidden />
          Loading topics
        </div>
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
      <Table aria-label='Topics' aria-busy={isLoading} className={classes.table}>
        <thead>
          <tr>
            <th scope='col'>Topic</th>
            <th scope='col'>Examiner</th>
            <th scope='col'>Supervisors</th>
            <th scope='col'>Created</th>
            <th scope='col'>Actions</th>
          </tr>
        </thead>
        <tbody>
          {content.map((topic) => (
            <tr key={topic.topicId}>
              <td>
                <div className={classes.title}>
                  <Link to={`/topics/${topic.topicId}`}>{topic.title}</Link>
                  {topic.state === TopicState.PAUSED && (
                    <Tag size='sm' severity='warn'>
                      {pausedLabel(topic)}
                    </Tag>
                  )}
                </div>
                <div className={classes.types}>
                  {topic.thesisTypes?.map((type) => formatThesisType(type)).join(', ') ??
                    'Any thesis type'}
                </div>
              </td>
              <td data-label='Examiner'>
                <PersonList users={topic.examiners ?? []} />
              </td>
              <td data-label='Supervisors'>
                <PersonList users={topic.supervisors ?? []} />
              </td>
              <td data-label='Created' className={classes.date}>
                {formatDate(topic.createdAt)}
              </td>
              <td>
                <TopicActions topic={topic} onEdit={onEdit} />
              </td>
            </tr>
          ))}
        </tbody>
      </Table>
      {topics.totalElements > limit && (
        <Paginator
          aria-label='Pages of the topic list'
          totalRecords={topics.totalElements}
          page={page}
          pageSize={limit}
          showRowsPerPage={false}
          onPageChange={setPage}
        />
      )}
    </Section>
  )
}

const pausedLabel = (topic: ITopicOverview) =>
  topic.applicationsResumeAt
    ? `Paused, resumes ${formatDate(topic.applicationsResumeAt)}`
    : 'Paused'
