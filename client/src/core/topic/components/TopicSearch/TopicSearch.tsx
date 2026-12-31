import type { ReactNode } from 'react'
import { thesisTypeOptions } from '@/core/config/options'
import type { ILightResearchGroup } from '@/core/group/requests/responses/researchGroup'
import type { ITopicSearch } from '@/core/topic/hooks/useTopicSearch'
import { SearchFilters } from '@/core/ui/SearchFilters'

interface ITopicSearchProps {
  search: ITopicSearch
  /** `undefined` while they are loading. */
  researchGroups: ILightResearchGroup[] | undefined
  /** `false` on the page of a research group. */
  withGroupFilter?: boolean
  /** Shown below the search field, such as the choice between two lists. */
  children?: ReactNode
}

/** Search field and filters of a topic list. */
export const TopicSearch = (props: ITopicSearchProps) => {
  const { search, researchGroups, withGroupFilter = true, children } = props

  return (
    <SearchFilters
      compact
      search={{ label: 'Search topics', value: search.text, onChange: search.setText }}
      filters={[
        {
          label: 'Thesis type',
          options: thesisTypeOptions(),
          value: search.types,
          onChange: search.setTypes,
        },
        ...(withGroupFilter
          ? [
              {
                label: 'Research group',
                searchable: true,
                options: researchGroups
                  ?.map(({ id, name }) => ({ value: id, label: name }))
                  .sort((a, b) => a.label.localeCompare(b.label)),
                value: search.groups,
                onChange: search.setGroups,
                unknownLabel: 'Unknown research group',
              },
            ]
          : []),
      ]}
    >
      {children}
    </SearchFilters>
  )
}
