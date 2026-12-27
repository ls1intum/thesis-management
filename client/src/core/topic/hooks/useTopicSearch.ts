import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { GLOBAL_CONFIG } from '@/core/config/global'
import { useDebounced } from '@/core/hooks/debounce'

export type TopicView = 'OPEN' | 'PUBLISHED'

export type ITopicSearch = ReturnType<typeof useTopicSearch>

const PUBLISHED = 'published'

const listOf = (value: string | null) => value?.split(',').filter(Boolean) ?? []

/** Search and filters of a topic list. They are part of the address, so a filtered list can be shared and reloaded. */
export const useTopicSearch = () => {
  const [params, setParams] = useSearchParams()

  const setParam = (name: string, value: string) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (value) {
          next.set(name, value)
        } else {
          next.delete(name)
        }
        return next
      },
      { replace: true },
    )

  const search = params.get('search') ?? ''
  const [text, setText] = useState(search)
  const settledText = useDebounced(text, 300)

  // Another address, such as after a click on the logo, replaces the text. The field itself changed it otherwise.
  const [knownSearch, setKnownSearch] = useState(search)
  if (search !== knownSearch) {
    setKnownSearch(search)
    if (search !== settledText) {
      setText(search)
    }
  }

  useEffect(() => {
    if (settledText !== search) {
      setParam('search', settledText)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new text changes the address, not the other way around
  }, [settledText])

  // Earlier versions put the label of the view into the address
  const isPublished = [PUBLISHED, 'Published Topics', GLOBAL_CONFIG.topic_views_options.PUBLISHED]
    .filter(Boolean)
    .includes(params.get('view') ?? '')

  return {
    /** What is in the search field right now. */
    text,
    setText,
    /** What to search for: the text once nobody is typing anymore. */
    search,
    types: listOf(params.get('types')),
    setTypes: (types: string[]) => setParam('types', types.join(',')),
    groups: listOf(params.get('groups')),
    setGroups: (groups: string[]) => setParam('groups', groups.join(',')),
    view: (isPublished ? 'PUBLISHED' : 'OPEN') satisfies TopicView,
    setView: (view: TopicView) => setParam('view', view === 'PUBLISHED' ? PUBLISHED : ''),
  }
}
