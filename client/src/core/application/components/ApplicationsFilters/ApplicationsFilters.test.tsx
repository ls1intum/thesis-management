import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, userEvent } from '@/../test/render'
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

const topicFilter = () => screen.getByRole('combobox', { name: 'Topic' })
const choose = async (name: string | RegExp) => {
  await userEvent.click(topicFilter())
  await userEvent.click(await screen.findByRole('option', { name }))
}

describe('ApplicationsFilters — issue #948 suggested topics', () => {
  it('are included until they are switched off', async () => {
    render(<ApplicationsFilters />)
    expect(topicFilter()).toHaveTextContent('Topic: All')

    await choose(/^Suggested topics/)
    expect(filters).toEqual({ includeSuggestedTopics: false })
  })

  it('do not depend on the chosen topics', async () => {
    filters = { topics: ['topic-1'], includeSuggestedTopics: false }
    render(<ApplicationsFilters />)
    expect(topicFilter()).toHaveTextContent('Topic: Code review')

    await choose(/^Suggested topics/)
    expect(filters).toEqual({ topics: ['topic-1'], includeSuggestedTopics: true })
  })
})

describe('ApplicationsFilters — own topics', () => {
  beforeEach(() => {
    // The provider fills in the ids of the own topics
    filters = { topics: ['topic-1'], states: [ApplicationState.NOT_ASSESSED] }
    ownTopics = { available: true, chosen: true }
  })

  it('shows them as one filter, which can be removed', async () => {
    render(<ApplicationsFilters />)
    expect(screen.getByRole('combobox', { name: 'State' })).toHaveTextContent('Not assessed')
    expect(topicFilter()).toHaveTextContent('Topic: My topics + suggested')

    await choose('All topics')
    expect(filters.topics).toEqual([])
  })

  it('are replaced by a single topic', async () => {
    render(<ApplicationsFilters />)
    await choose('Anomaly detection')
    expect(filters.topics).toEqual(['topic-2'])
  })

  it('replace single topics', async () => {
    ownTopics = { available: true, chosen: false }
    render(<ApplicationsFilters />)
    await choose('My topics')
    expect(filters.topics).toBeUndefined()
  })
})

describe('ApplicationsFilters — student filter', () => {
  it('takes the place of the other filters and can be cleared', async () => {
    studentFilter = 'student-1'
    render(<ApplicationsFilters />)

    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument()
    expect(screen.queryByPlaceholderText(/search applications/i)).not.toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'Topic' })).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Clear student filter' }))
    expect(clearStudentFilter).toHaveBeenCalledTimes(1)
  })
})
