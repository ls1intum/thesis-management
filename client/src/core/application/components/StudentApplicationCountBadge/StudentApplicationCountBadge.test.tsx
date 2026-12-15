import { describe, expect, it } from 'vitest'
import { MemoryRouter } from 'react-router'
import { renderWithProviders, screen, userEvent } from '@/../test/render'
import StudentApplicationCountBadge from '@/core/application/components/StudentApplicationCountBadge/StudentApplicationCountBadge'
import type { IApplication } from '@/core/application/requests/responses/application'
import { ApplicationState } from '@/core/application/requests/responses/application'
import {
  getTotalApplicationCount,
  moveApplicationCount,
} from '@/core/application/components/StudentApplicationCountBadge/studentApplicationCounts'

const makeApplication = (counts: IApplication['studentApplicationCounts']): IApplication =>
  ({
    applicationId: 'application-1',
    user: { userId: 'student-1', firstName: 'Ada', lastName: 'Lovelace' },
    state: ApplicationState.NOT_ASSESSED,
    studentApplicationCounts: counts,
  }) as unknown as IApplication

const renderBadge = (application: IApplication) =>
  renderWithProviders(
    <MemoryRouter>
      <StudentApplicationCountBadge application={application} />
    </MemoryRouter>,
  )

describe('StudentApplicationCountBadge', () => {
  it('renders nothing when the server sent no counts', () => {
    renderBadge(makeApplication(undefined))
    expect(screen.queryByRole('link')).not.toBeInTheDocument()

    renderBadge(makeApplication(null))
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })

  it('shows the total and links to the list filtered to the student', () => {
    renderBadge(makeApplication({ NOT_ASSESSED: 1, INTERVIEWING: 0, ACCEPTED: 0, REJECTED: 2 }))

    const link = screen.getByRole('link', { name: /3 applications in this group/i })
    expect(link).toHaveAttribute('href', '/applications/application-1?student=student-1')
  })

  it('uses the singular for a single application', () => {
    renderBadge(makeApplication({ NOT_ASSESSED: 1, INTERVIEWING: 0, ACCEPTED: 0, REJECTED: 0 }))

    expect(screen.getByRole('link', { name: /^1 application in this group$/i })).toBeInTheDocument()
  })

  it('shows the breakdown by state on hover', async () => {
    const user = userEvent.setup()
    renderBadge(makeApplication({ NOT_ASSESSED: 1, INTERVIEWING: 2, ACCEPTED: 0, REJECTED: 3 }))

    await user.hover(screen.getByRole('link'))

    const tooltip = await screen.findByRole('tooltip')
    expect(tooltip).toHaveTextContent('Not assessed1')
    expect(tooltip).toHaveTextContent('Interviewing2')
    expect(tooltip).toHaveTextContent('Accepted0')
    expect(tooltip).toHaveTextContent('Rejected3')
  })
})

describe('studentApplicationCounts', () => {
  it('sums all states and treats missing states as zero', () => {
    expect(getTotalApplicationCount({ NOT_ASSESSED: 2, REJECTED: 1 })).toBe(3)
  })

  it('moves one application between states', () => {
    expect(
      moveApplicationCount(
        { NOT_ASSESSED: 2, INTERVIEWING: 0, ACCEPTED: 0, REJECTED: 0 },
        ApplicationState.NOT_ASSESSED,
        ApplicationState.INTERVIEWING,
      ),
    ).toEqual({ NOT_ASSESSED: 1, INTERVIEWING: 1, ACCEPTED: 0, REJECTED: 0 })
  })

  it('keeps the counts when they are missing or the state does not change', () => {
    expect(
      moveApplicationCount(undefined, ApplicationState.NOT_ASSESSED, ApplicationState.INTERVIEWING),
    ).toBeUndefined()

    const counts = { NOT_ASSESSED: 1 }
    expect(
      moveApplicationCount(counts, ApplicationState.INTERVIEWING, ApplicationState.INTERVIEWING),
    ).toBe(counts)
  })
})
