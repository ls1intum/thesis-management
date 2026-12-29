import { startTransition, useEffect, useMemo, useOptimistic, useState } from 'react'
import { useSearchParams } from 'react-router'
import { GLOBAL_CONFIG } from '@/core/config/global'
import { useDebounced } from '@/core/hooks/debounce'

export type TopicView = 'OPEN' | 'PUBLISHED'

export type ITopicSearch = ReturnType<typeof useTopicSearch>

const PUBLISHED = 'published'

const listOf = (value: string | null) => value?.split(',').filter(Boolean) ?? []

/** Search and filters of a topic list. They are part of the address, so a filtered list can be shared and reloaded. */
export const useTopicSearch = () => {
  const [address, setAddress] = useSearchParams()
  // The router changes the address with low priority. Until then, a filter would seem to ignore the click.
  const [params, setParams] = useOptimistic(address)

  const setParam = (name: string, value: string) =>
    startTransition(() => {
      const next = new URLSearchParams(params)
      if (value) {
        next.set(name, value)
      } else {
        next.delete(name)
      }
      setParams(next)
      setAddress(next, { replace: true })
    })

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

  const view: TopicView = isPublished ? 'PUBLISHED' : 'OPEN'

  const types = params.get('types')
  const groups = params.get('groups')
  const filters = useMemo(
    () => ({ search, types: listOf(types), researchGroupIds: listOf(groups) }),
    [search, types, groups],
  )

  return {
    /** What is in the search field right now. */
    text,
    setText,
    /** What to search for. The text follows once nobody is typing anymore. */
    filters,
    types: filters.types,
    setTypes: (next: string[]) => setParam('types', next.join(',')),
    groups: filters.researchGroupIds,
    setGroups: (next: string[]) => setParam('groups', next.join(',')),
    view: view,
    setView: (next: TopicView) => setParam('view', next === 'PUBLISHED' ? PUBLISHED : ''),
  }
}
