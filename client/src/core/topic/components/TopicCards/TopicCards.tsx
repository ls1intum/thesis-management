import { GraduationCapIcon, UsersThreeIcon } from '@phosphor-icons/react'
import { EmptyState, Tag, buttonAttributes } from '@tumaet/ui-react'
import { Link, useNavigate } from 'react-router'
import ResearchGroupLink from '@/core/group/components/ResearchGroupLink/ResearchGroupLink'
import { useIsSmallerBreakpoint } from '@/core/hooks/theme'
import { useTopicsContext } from '@/core/topic/providers/TopicsProvider/hooks'
import type { ITopicOverview } from '@/core/topic/requests/responses/topic'
import { TopicState } from '@/core/topic/requests/responses/topic'
import type { CardLayout } from '@/core/ui/CardList'
import { CardDetail, CardList, ListCard } from '@/core/ui/CardList'
import { ListPaginator } from '@/core/ui/ListPaginator'
import { ListTable, rowTitle } from '@/core/ui/ListTable'
import { Loading } from '@/core/ui/Loading'
import { Person } from '@/core/ui/Person'
import { PersonList } from '@/core/ui/PersonList'
import { Section } from '@/core/ui/Section'
import { TopicTypeTags } from './TopicTypeTags'

interface ITopicCardsProps {
  layout?: CardLayout
  /** The address names the group, so nobody can remove it as a filter. */
  isGroupFixed?: boolean
}

/** Topics of the surrounding `TopicsProvider` for people who look for one, as cards or as a table. */
export const TopicCards = ({ layout = 'grid', isGroupFixed }: ITopicCardsProps) => {
  const navigate = useNavigate()
  const isPhone = useIsSmallerBreakpoint('sm')
  const { topics, filters, page, setPage, limit, isLoading } = useTopicsContext()

  if (!topics) {
    return <Loading>Loading topics</Loading>
  }

  const content = topics.content ?? []

  if (content.length === 0) {
    const isFiltered = [
      filters.search,
      filters.types,
      !isGroupFixed && filters.researchGroupIds,
    ].some((filter) => filter && filter.length > 0)
    return (
      <EmptyState
        title='No topics found'
        description={
          isFiltered
            ? 'Change the search or remove a filter.'
            : 'There are no open topics at the moment.'
        }
      />
    )
  }

  const paginator = (
    <ListPaginator
      label='Pages of the topics'
      total={topics.totalElements}
      page={page}
      pageSize={limit}
      onPageChange={setPage}
    />
  )

  if (layout === 'list' && !isPhone) {
    return (
      <Section flush>
        <ListTable
          label='Topics'
          centered
          busy={isLoading}
          rows={content}
          rowKey={({ topicId }) => topicId}
          onRowClick={({ topicId }) => void navigate(`/topics/${topicId}`)}
          columns={[
            {
              key: 'title',
              title: 'Topic',
              render: ({ topicId, title }) => (
                <Link to={`/topics/${topicId}`} className={rowTitle}>
                  {title}
                </Link>
              ),
            },
            {
              key: 'types',
              title: 'Thesis type',
              render: ({ thesisTypes }) => <TopicTypeTags types={thesisTypes} />,
            },
            {
              key: 'supervisors',
              title: 'Supervisor',
              render: ({ supervisors }) => <PersonList users={supervisors ?? []} />,
            },
            {
              key: 'researchGroup',
              title: 'Research group',
              render: ({ researchGroup }) => <ResearchGroupLink group={researchGroup} />,
            },
            {
              key: 'actions',
              title: 'Actions',
              titleHidden: true,
              render: (topic) =>
                topic.state === TopicState.PAUSED ? <PausedTag /> : <ApplyLink topic={topic} />,
            },
          ]}
        />
        {paginator}
      </Section>
    )
  }

  return (
    <>
      <CardList label='Topics' layout='grid' busy={isLoading}>
        {content.map((topic) => (
          <ListCard
            key={topic.topicId}
            title={<Link to={`/topics/${topic.topicId}`}>{topic.title}</Link>}
            details={
              <>
                <CardDetail icon={<GraduationCapIcon />}>
                  <TopicTypeTags types={topic.thesisTypes} />
                </CardDetail>
                {topic.researchGroup && (
                  <CardDetail icon={<UsersThreeIcon />}>
                    <ResearchGroupLink group={topic.researchGroup} />
                  </CardDetail>
                )}
              </>
            }
            actions={<ApplyLink topic={topic} />}
          >
            {(topic.supervisors ?? []).map((user) => (
              <Person key={user.userId} user={user} />
            ))}
            {topic.state === TopicState.PAUSED && <PausedTag />}
          </ListCard>
        ))}
      </CardList>
      {paginator}
    </>
  )
}

const PausedTag = () => (
  <Tag size='sm' severity='warn'>
    Paused
  </Tag>
)

const ApplyLink = ({ topic }: { topic: ITopicOverview }) =>
  topic.state === TopicState.OPEN && (
    <Link
      to={`/submit-application/${topic.topicId}`}
      aria-label={`Apply for ${topic.title}`}
      {...buttonAttributes({ size: 'small' })}
    >
      Apply
    </Link>
  )
