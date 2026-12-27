import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router'
import { renderWithProviders, screen } from '@/../test/render'
import ThesisHeader from '@/thesis/pages/ThesisPage/components/ThesisHeader/ThesisHeader'
import { ThesisState } from '@/thesis/requests/responses/thesis'

const useLoadedThesisContext = vi.fn()
vi.mock('@/thesis/providers/ThesisProvider/hooks', () => ({
  useLoadedThesisContext: () => useLoadedThesisContext(),
}))

const renderHeader = (thesis: { state: ThesisState; endDate?: string }) => {
  useLoadedThesisContext.mockReturnValue({
    thesis: { thesisId: 'thesis-1', title: 'A Thesis', ...thesis },
    access: { student: true, supervisor: false, examiner: false },
  })

  renderWithProviders(
    <MemoryRouter>
      <ThesisHeader />
    </MemoryRouter>,
  )
}

describe('ThesisHeader: submission deadline', () => {
  beforeEach(() => {
    useLoadedThesisContext.mockReset()
  })

  it.each([ThesisState.PROPOSAL, ThesisState.WRITING])(
    'is shown to the student before the submission (%s)',
    (state) => {
      renderHeader({ state, endDate: '2027-05-31T12:00:00Z' })

      expect(screen.getByText('Submission deadline: 2027-05-31')).toBeVisible()
    },
  )

  it('says so when no deadline is set, because the dashboard sends students here to check it', () => {
    renderHeader({ state: ThesisState.WRITING })

    expect(screen.getByText('Submission deadline: not set yet')).toBeVisible()
  })

  it('is gone once the thesis is submitted', () => {
    renderHeader({ state: ThesisState.SUBMITTED, endDate: '2027-05-31T12:00:00Z' })

    expect(screen.queryByText(/Submission deadline/)).toBeNull()
  })
})
