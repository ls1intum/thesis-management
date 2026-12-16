import { describe, expect, test } from 'vitest'
import { renderWithProviders, screen } from '@/../test/render'
import ApplicationLimitInfo from '@/core/application/components/ApplicationLimitInfo/ApplicationLimitInfo'

const LIMIT_REACHED_TEXT =
  'You can apply again once one of your open applications in this research group has been accepted or rejected.'

describe('ApplicationLimitInfo', () => {
  test('shows nothing when the research group has no limit', () => {
    renderWithProviders(<ApplicationLimitInfo limit={{}} />)

    expect(screen.queryByText(/open application/)).not.toBeInTheDocument()
  })

  test('shows only the limit to visitors who are not logged in', () => {
    renderWithProviders(<ApplicationLimitInfo limit={{ maxOpenApplications: 3 }} />)

    expect(
      screen.getByText('This research group accepts up to 3 open applications per student.'),
    ).toBeInTheDocument()
    expect(screen.queryByText(/You have/)).not.toBeInTheDocument()
    expect(screen.queryByText(LIMIT_REACHED_TEXT)).not.toBeInTheDocument()
  })

  test('shows the open applications of a logged-in student', () => {
    renderWithProviders(
      <ApplicationLimitInfo limit={{ maxOpenApplications: 3, openApplications: 2 }} />,
    )

    expect(
      screen.getByText('You have 2 of 3 open applications in this research group.'),
    ).toBeInTheDocument()
    expect(screen.queryByText(LIMIT_REACHED_TEXT)).not.toBeInTheDocument()
  })

  test('explains when the student can apply again once the limit is reached', () => {
    renderWithProviders(
      <ApplicationLimitInfo limit={{ maxOpenApplications: 1, openApplications: 1 }} />,
    )

    expect(
      screen.getByText('This research group accepts up to 1 open application per student.'),
    ).toBeInTheDocument()
    expect(screen.getByText(LIMIT_REACHED_TEXT)).toBeInTheDocument()
  })

  // When the limit was lowered, a student can have more open applications than allowed.
  test('treats more open applications than allowed as reached', () => {
    renderWithProviders(
      <ApplicationLimitInfo limit={{ maxOpenApplications: 2, openApplications: 4 }} />,
    )

    expect(screen.getByText(LIMIT_REACHED_TEXT)).toBeInTheDocument()
  })

  test('leaves out the explanation when the limit does not apply', () => {
    renderWithProviders(
      <ApplicationLimitInfo
        limit={{ maxOpenApplications: 2, openApplications: 2 }}
        showLimitReached={false}
      />,
    )

    expect(
      screen.getByText('You have 2 of 2 open applications in this research group.'),
    ).toBeInTheDocument()
    expect(screen.queryByText(LIMIT_REACHED_TEXT)).not.toBeInTheDocument()
  })
})
