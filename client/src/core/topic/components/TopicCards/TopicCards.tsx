import { Link } from 'react-router'
import { EmptyState, Tag, buttonAttributes } from '@tumaet/ui-react'
import ResearchGroupLink from '@/core/group/components/ResearchGroupLink/ResearchGroupLink'
import { useTopicsContext } from '@/core/topic/providers/TopicsProvider/hooks'
import type { ITopicOverview } from '@/core/topic/requests/responses/topic'
import { TopicState } from '@/core/topic/requests/responses/topic'
import type { CardLayout } from '@/core/ui/CardList'
import { CardList, ListCard } from '@/core/ui/CardList'
import { ListPaginator } from '@/core/ui/ListPaginator'
import { Loading } from '@/core/ui/Loading'
import { Person } from '@/core/ui/Person'
import { formatThesisType } from '@/core/utils/format'

interface ITopicCardsProps {
  layout?: CardLayout
  /** The address names the group, so nobody can remove it as a filter. */
  isGroupFixed?: boolean
}

/** Topics of the surrounding `TopicsProvider` for people who look for one. */
export const TopicCards = ({ layout, isGroupFixed }: ITopicCardsProps) => {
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

  return (
    <>
      <CardList label='Topics' layout={layout} busy={isLoading}>
        {content.map((topic) => (
          <ListCard
            key={topic.topicId}
            title={<Link to={`/topics/${topic.topicId}`}>{topic.title}</Link>}
            details={describeTopic(topic)}
            actions={
              topic.state === TopicState.OPEN && (
                <Link
                  to={`/submit-application/${topic.topicId}`}
                  aria-label={`Apply for ${topic.title}`}
                  {...buttonAttributes({ size: 'small', variant: 'outlined' })}
                >
                  Apply
                </Link>
              )
            }
          >
            {(topic.supervisors ?? []).map((user) => (
              <Person key={user.userId} user={user} />
            ))}
            {topic.state === TopicState.PAUSED && (
              <Tag size='sm' severity='warn'>
                Paused
              </Tag>
            )}
          </ListCard>
        ))}
      </CardList>
      <ListPaginator
        label='Pages of the topics'
        total={topics.totalElements}
        page={page}
        pageSize={limit}
        onPageChange={setPage}
      />
    </>
  )
}

const describeTopic = ({ thesisTypes, researchGroup }: ITopicOverview) => {
  const types = thesisTypes?.map((type) => formatThesisType(type)).join(' or ')
  return (
    <>
      {types || 'Any thesis type'}
      {researchGroup && (
        <>
          {' at '}
          <ResearchGroupLink group={researchGroup} />
        </>
      )}
    </>
  )
}
