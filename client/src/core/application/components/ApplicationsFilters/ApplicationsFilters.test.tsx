import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderWithProviders, screen, userEvent } from '@/../test/render'
import ApplicationsFilters from '@/core/application/components/ApplicationsFilters/ApplicationsFilters'
import type { IApplicationsFilters } from '@/core/application/providers/ApplicationsProvider/context'

const setFilters = vi.fn()
const setSort = vi.fn()
const clearStudentFilter = vi.fn()
let filters: IApplicationsFilters = { includeSuggestedTopics: true }
let studentFilter: string | undefined

vi.mock('@/core/application/providers/ApplicationsProvider/hooks', () => ({
  useApplicationsContext: () => ({
    topics: {},
    filters,
    setFilters: (updater: (prev: IApplicationsFilters) => IApplicationsFilters) => {
      const next = typeof updater === 'function' ? updater(filters) : updater
      filters = next
      setFilters(next)
    },
    sort: { column: 'createdAt', direction: 'asc' },
    setSort,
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

describe('ApplicationsFilters — issue #948 suggested-topics toggle', () => {
  beforeEach(() => {
    setFilters.mockReset()
    setSort.mockReset()
    filters = { includeSuggestedTopics: true }
    studentFilter = undefined
  })

  it('renders an "Include suggested topics" switch defaulting to checked', () => {
    renderWithProviders(<ApplicationsFilters />)
    const toggle = screen.getByRole('switch', { name: /include suggested topics/i })
    expect(toggle).toBeChecked()
  })

  it('treats undefined includeSuggestedTopics as on', () => {
    filters = {}
    renderWithProviders(<ApplicationsFilters />)
    expect(screen.getByRole('switch', { name: /include suggested topics/i })).toBeChecked()
  })

  it('flips the filter to false when the user turns the switch off', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ApplicationsFilters />)
    await user.click(screen.getByRole('switch', { name: /include suggested topics/i }))
    expect(setFilters).toHaveBeenCalledWith(
      expect.objectContaining({ includeSuggestedTopics: false }),
    )
  })
})

describe('ApplicationsFilters — student filter', () => {
  beforeEach(() => {
    clearStudentFilter.mockReset()
    filters = { includeSuggestedTopics: true }
    studentFilter = 'student-1'
  })

  it('shows the student and hides the other filters', () => {
    renderWithProviders(<ApplicationsFilters />)

    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument()
    expect(screen.queryByPlaceholderText(/search applications/i)).not.toBeInTheDocument()
    expect(
      screen.queryByRole('switch', { name: /include suggested topics/i }),
    ).not.toBeInTheDocument()
  })

  it('clears the student filter with the remove button', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ApplicationsFilters />)

    await user.click(screen.getByRole('button', { name: /clear student filter/i }))
    expect(clearStudentFilter).toHaveBeenCalledTimes(1)
  })
})
