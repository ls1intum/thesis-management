import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders, screen, userEvent } from '@/../test/render'
import type { IApplicationsFilters } from '@/core/application/providers/ApplicationsProvider/context'
import { ApplicationState } from '@/core/application/requests/responses/application'
import ApplicationsFilters from './ApplicationsFilters'

const clearStudentFilter = vi.fn()
let filters: IApplicationsFilters = {}
let ownTopics = { available: false, chosen: false }
let studentFilter: string | undefined

vi.mock('@/core/application/providers/ApplicationsProvider/hooks', () => ({
  useApplicationsContext: () => ({
    topics: [
      { topicId: 'topic-1', title: 'Code review' },
      { topicId: 'topic-2', title: 'Anomaly detection' },
    ],
    filters,
    ownTopics,
    setFilters: (updater: (prev: IApplicationsFilters) => IApplicationsFilters) => {
      filters = updater(filters)
    },
    sort: { column: 'createdAt', direction: 'asc' },
    setSort: vi.fn(),
    applications: {
      content: [
        {
          applicationId: 'application-1',
          user: { userId: 'student-1', firstName: 'Ada', lastName: 'Lovelace' },
        },
      ],
    },
    studentFilter,
    clearStudentFilter,
  }),
}))

beforeEach(() => {
  clearStudentFilter.mockReset()
  filters = {}
  ownTopics = { available: false, chosen: false }
  studentFilter = undefined
})

describe('ApplicationsFilters — issue #948 suggested-topics toggle', () => {
  const toggle = () => screen.getByRole('switch', { name: /include suggested topics/i })

  it('is on unless it is switched off', async () => {
    renderWithProviders(<ApplicationsFilters />)
    expect(toggle()).toBeChecked()

    await userEvent.click(toggle())
    expect(filters.includeSuggestedTopics).toBe(false)
  })
})

describe('ApplicationsFilters — own topics', () => {
  const choose = async (name: string) => {
    await userEvent.click(screen.getByRole('button', { name: /filter and sort/i }))
    await userEvent.click(await screen.findByRole('checkbox', { name }))
  }

  beforeEach(() => {
    // The provider fills in the ids of the own topics
    filters = { topics: ['topic-1'], states: [ApplicationState.NOT_ASSESSED] }
    ownTopics = { available: true, chosen: true }
  })

  it('shows them as one filter, which can be removed', async () => {
    renderWithProviders(<ApplicationsFilters />)
    expect(screen.getByText('Not assessed')).toBeInTheDocument()
    expect(screen.queryByText('Code review')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Remove My topics' }))
    expect(filters.topics).toEqual([])
  })

  it('are replaced by a single topic', async () => {
    renderWithProviders(<ApplicationsFilters />)
    await choose('Anomaly detection')
    expect(filters.topics).toEqual(['topic-2'])
  })

  it('replace single topics', async () => {
    ownTopics = { available: true, chosen: false }
    renderWithProviders(<ApplicationsFilters />)
    await choose('My topics')
    expect(filters.topics).toBeUndefined()
  })
})

describe('ApplicationsFilters — student filter', () => {
  it('takes the place of the other filters and can be cleared', async () => {
    studentFilter = 'student-1'
    renderWithProviders(<ApplicationsFilters />)

    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument()
    expect(screen.queryByPlaceholderText(/search applications/i)).not.toBeInTheDocument()
    expect(screen.queryByRole('switch')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Clear student filter' }))
    expect(clearStudentFilter).toHaveBeenCalledTimes(1)
  })
})
