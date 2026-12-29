import { useResearchGroups } from '@/core/hooks/fetcher'
import { TopicCards } from '@/core/topic/components/TopicCards/TopicCards'
import { TopicSearch } from '@/core/topic/components/TopicSearch/TopicSearch'
import { useTopicSearch } from '@/core/topic/hooks/useTopicSearch'
import TopicsProvider from '@/core/topic/providers/TopicsProvider/TopicsProvider'

const PAGE_SIZE = 12

/** The same list as on the start page: a topic opens its page, "Apply" goes on with the application. */
const SelectTopicStep = () => {
  const search = useTopicSearch()
  const researchGroups = useResearchGroups()

  return (
    <>
      <TopicSearch search={search} researchGroups={researchGroups} />
      <TopicsProvider limit={PAGE_SIZE} researchSpecific={false} initialFilters={search.filters}>
        <TopicCards />
      </TopicsProvider>
    </>
  )
}

export default SelectTopicStep
