import { useEffect, useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { renderWithProviders, screen, userEvent } from '@/../test/render'
import type { ITopicsFilters } from '@/core/topic/providers/TopicsProvider/context'
import { TopicsContext } from '@/core/topic/providers/TopicsProvider/context'
import { TopicState } from '@/core/topic/requests/responses/topic'
import TopicsFilters from './TopicsFilters'

const setPage = vi.fn()
let filters: ITopicsFilters

const Filters = () => {
  const [value, setFilters] = useState<ITopicsFilters>({
    states: [TopicState.OPEN, TopicState.PAUSED],
    researchSpecific: true,
  })
  useEffect(() => {
    filters = value
  }, [value])
  return (
    <TopicsContext
      value={{
        topics: undefined,
        filters: value,
        setFilters,
        page: 1,
        setPage,
        limit: 20,
        updateTopic: vi.fn(),
        addTopic: vi.fn(),
        isLoading: false,
      }}
    >
      <TopicsFilters />
    </TopicsContext>
  )
}

const option = (name: string) => screen.getByRole('button', { name })

describe('TopicsFilters', () => {
  it('starts with the open topics, which include the paused ones', () => {
    renderWithProviders(<Filters />)
    expect(option('Open')).toHaveAttribute('aria-pressed', 'true')
    expect(option('Paused')).toHaveAttribute('aria-pressed', 'false')
  })

  it('filters by one state and starts again on the first page', async () => {
    renderWithProviders(<Filters />)
    await userEvent.click(option('Draft'))
    expect(filters).toEqual({ states: [TopicState.DRAFT], researchSpecific: true })
    expect(setPage).toHaveBeenCalledWith(0)

    await userEvent.click(option('Open'))
    expect(filters.states).toEqual([TopicState.OPEN, TopicState.PAUSED])
  })

  it('keeps the active state when it is clicked again', async () => {
    renderWithProviders(<Filters />)
    await userEvent.click(option('Paused'))
    await userEvent.click(option('Paused'))
    expect(option('Paused')).toHaveAttribute('aria-pressed', 'true')
    expect(filters.states).toEqual([TopicState.PAUSED])
  })
})
