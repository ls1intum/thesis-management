import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, test, vi } from 'vitest'

const requestMock = vi.hoisted(() => ({ doRequest: vi.fn() }))
const authMock = vi.hoisted(() => ({
  useUser: vi.fn(),
  useManagementAccess: vi.fn(),
  useHasGroupAccess: vi.fn(),
}))

vi.mock('@/core/requests/request', () => requestMock)
vi.mock('@/core/utils/notification', () => ({ showSimpleError: vi.fn() }))
vi.mock('@/core/hooks/authentication', () => authMock)
vi.mock('@/core/application/providers/ApplicationsProvider/ApplicationsProvider', () => ({
  default: ({ defaultTopics }: { defaultTopics: string[] }) => (
    <p>Applications for {defaultTopics.join()}</p>
  ),
}))

import { renderWithProviders, screen, within } from '@/../test/render'
import TopicPage from './TopicPage'

const person = (userId: string, firstName: string, lastName: string) => ({
  userId,
  firstName,
  lastName,
})

const topic = {
  topicId: 't1',
  title: 'Automated Code Review',
  state: 'OPEN',
  thesisTypes: ['MASTER'],
  createdAt: '2026-12-01T10:00:00Z',
  publishedAt: '2026-12-05T10:00:00Z',
  problemStatement: '<p>Reviews take <strong>time</strong>.</p>',
  goals: '<p>Save time.</p>',
  examiners: [person('1', 'Ada', 'Lovelace')],
  supervisors: [person('2', 'Grace', 'Hopper')],
  researchGroup: { id: 'g1', name: 'Applied Software Engineering' },
}

type Respond = (response: { ok: boolean; status: number; data?: unknown }) => void

const open = (
  shownTopic: object | undefined,
  limit: { maxOpenApplications?: number; openApplications?: number } = {},
) => {
  requestMock.doRequest.mockImplementation((url: string, _: unknown, respond: Respond) => {
    const data = url === '/v2/topics/t1' ? shownTopic : limit
    respond({ ok: data !== undefined, status: data ? 200 : 404, data })
    return () => undefined
  })
  return renderWithProviders(
    <MemoryRouter initialEntries={['/topics/t1']}>
      <Routes>
        <Route path='/topics/:topicId' element={<TopicPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

const asStaff = (researchGroupId: string) => {
  authMock.useUser.mockReturnValue({ userId: '9', researchGroupId })
  authMock.useManagementAccess.mockReturnValue(true)
}

const applyLink = () => screen.queryByRole('link', { name: 'Apply' })

beforeEach(() => {
  vi.clearAllMocks()
  authMock.useUser.mockReturnValue(undefined)
  authMock.useManagementAccess.mockReturnValue(false)
  authMock.useHasGroupAccess.mockReturnValue(false)
})

describe('Somebody who looks for a topic', () => {
  test('reads what it is about and who offers it', () => {
    open(topic)
    expect(screen.getByRole('heading', { level: 1, name: 'Automated Code Review' })).toBeVisible()
    expect(screen.getByRole('region', { name: 'Problem statement' })).toHaveTextContent(
      'Reviews take time.',
    )
    expect(screen.getByRole('region', { name: 'Goals' })).toHaveTextContent('Save time.')
    expect(screen.queryByRole('region', { name: 'Requirements' })).not.toBeInTheDocument()

    const details = screen.getByRole('region', { name: 'Details' })
    const value = (label: string) => within(details).getByRole('group', { name: label })
    expect(value('Research group')).toHaveTextContent('Applied Software Engineering')
    expect(value('Thesis type')).toHaveTextContent('Master Thesis')
    expect(value('Examiner')).toHaveTextContent('Ada Lovelace')
    expect(value('Supervisor')).toHaveTextContent('Grace Hopper')
    expect(value('Published')).toHaveTextContent('2026-12-05')
    expect(within(details).queryByRole('group', { name: 'Apply by' })).not.toBeInTheDocument()
  })

  test('sees the dates that are set', () => {
    open({ ...topic, applicationDeadline: '2027-01-31', intendedStart: '2027-03-01' })
    expect(screen.getByRole('group', { name: 'Apply by' })).toHaveTextContent('2027-01-31')
    expect(screen.getByRole('group', { name: 'Intended start' })).toHaveTextContent('2027-03-01')
  })

  test('can apply while applications are open', () => {
    open(topic, { maxOpenApplications: 3 })
    expect(applyLink()).toHaveAttribute('href', '/submit-application/t1')
    expect(screen.getByText(/accepts up to 3 open applications per student/)).toBeVisible()
  })

  test.each([
    ['PAUSED', 'This topic is not accepting new applications at the moment.'],
    ['CLOSED', 'Applications are not open for this topic.'],
  ])('reads why nobody can apply while the topic is %s', (state, reason) => {
    open({ ...topic, state })
    expect(applyLink()).not.toBeInTheDocument()
    expect(screen.getByText(reason)).toBeVisible()
  })

  test('reads when applying is possible again after too many applications', () => {
    open(topic, { maxOpenApplications: 2, openApplications: 2 })
    expect(applyLink()).not.toBeInTheDocument()
    expect(screen.getByText(/You can apply again once/)).toBeVisible()
  })

  test('is told that a topic does not exist', () => {
    open(undefined)
    expect(screen.queryByRole('heading', { name: 'Details' })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /not found/i })).toBeVisible()
  })
})

describe('Staff', () => {
  test('of the research group pause applications and see who applied', () => {
    asStaff('g1')
    open(topic)
    expect(applyLink()).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Pause applications' })).toBeVisible()
    expect(screen.getByRole('region', { name: 'Applications' })).toHaveTextContent(
      'Applications for t1',
    )
  })

  test('read until when applications are paused', () => {
    asStaff('g1')
    open({ ...topic, state: 'PAUSED', applicationsResumeAt: '2027-01-15T12:00:00Z' })
    expect(screen.getByText('Applications are paused and resume on 2027-01-15.')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Resume applications' })).toBeVisible()
  })

  test('of another research group only read the topic', () => {
    asStaff('g2')
    open(topic)
    expect(screen.queryByRole('button', { name: 'Pause applications' })).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Applications' })).not.toBeInTheDocument()
  })
})
