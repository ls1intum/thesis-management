import { MemoryRouter } from 'react-router'
import { beforeEach, expect, test, vi } from 'vitest'
import { act, render, screen, userEvent, within } from '@/../test/render'
import DashboardPage from './DashboardPage'

type Params = Record<string, unknown>
const server = vi.hoisted(() => ({
  isManagement: true,
  data: {} as Record<string, unknown[]>,
  requests: [] as Array<{ url: string; params?: Record<string, unknown> }>,
  /** Address whose answers wait until they are released. */
  slowUrl: undefined as string | undefined,
  waiting: [] as Array<() => void>,
}))

vi.mock('@/core/requests/request', () => ({
  doRequest: (
    url: string,
    { params }: { params?: Params },
    callback: (response: unknown) => void,
  ) => {
    server.requests.push({ url, params })
    const content = server.data[url] ?? []
    const answer = () =>
      callback({
        ok: true,
        status: 200,
        data: url.endsWith('/tasks')
          ? content
          : { content, totalElements: content.length, totalPages: 1 },
      })
    if (url === server.slowUrl) {
      server.waiting.push(answer)
    } else {
      answer()
    }
    return () => undefined
  },
}))
vi.mock('@/core/hooks/authentication', async (original) => ({
  ...(await original<object>()),
  useManagementAccess: () => server.isManagement,
  useLoggedInUser: () => ({ userId: 'me', groups: [] }),
}))

const person = { userId: 'p', firstName: 'Ada', lastName: 'Lovelace', avatar: null }
const thesis = {
  thesisId: 't1',
  title: 'Automated Code Review',
  type: 'MASTER',
  state: 'WRITING',
  startDate: '2026-01-01T12:00:00Z',
  endDate: '2026-07-01T12:00:00Z',
  createdAt: '2026-01-01T12:00:00Z',
  students: [person],
  supervisors: [person],
}
const application = {
  applicationId: 'a1',
  user: person,
  thesisTitle: 'Test Generation',
  state: 'NOT_ASSESSED',
  createdAt: '2026-12-01T10:00:00Z',
}

const open = () =>
  render(
    <MemoryRouter>
      <DashboardPage />
    </MemoryRouter>,
  )

const lastThesesRequest = () => server.requests.findLast(({ url }) => url === '/v2/theses')?.params

beforeEach(() => {
  localStorage.clear()
  server.isManagement = true
  server.data = { '/v2/theses': [thesis] }
  server.requests = []
  server.slowUrl = undefined
  server.waiting = []
})

const answerNow = () => act(() => server.waiting.splice(0).forEach((answer) => answer()))

test('lists running theses by deadline, and remembers the switch to the timeline', async () => {
  const { unmount } = open()
  const section = screen.getByRole('region', { name: 'My theses' })
  expect(within(section).getByRole('table', { name: 'Theses' })).toBeVisible()
  expect(lastThesesRequest()).toMatchObject({
    state: 'PROPOSAL,WRITING,SUBMITTED,ASSESSED,GRADED',
    sortBy: 'endDate',
    sortOrder: 'asc',
  })

  await userEvent.click(within(section).getByRole('button', { name: 'Timeline' }))
  expect(screen.queryByRole('table', { name: 'Theses' })).not.toBeInTheDocument()
  expect(screen.getByRole('slider', { name: 'Start of the timeline' })).toBeInTheDocument()

  // The active view cannot be switched off
  await userEvent.click(screen.getByRole('button', { name: 'Timeline' }))
  expect(screen.getByRole('button', { name: 'Timeline' })).toHaveAttribute('aria-pressed', 'true')

  unmount()
  open()
  expect(screen.getByRole('button', { name: 'Timeline' })).toHaveAttribute('aria-pressed', 'true')
})

test('shows students all their theses, the latest first', () => {
  server.isManagement = false
  open()
  expect(screen.getByRole('link', { name: 'Automated Code Review' })).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Timeline' })).not.toBeInTheDocument()
  expect(lastThesesRequest()).toMatchObject({ state: '', sortBy: 'endDate', sortOrder: 'desc' })
})

test('leads students without applications to the application form', () => {
  server.isManagement = false
  server.data = {}
  open()
  const section = screen.getByRole('region', { name: 'My applications' })
  expect(within(section).getByRole('link', { name: 'New application' })).toHaveAttribute(
    'href',
    '/submit-application',
  )
  expect(screen.queryByRole('region', { name: 'My theses' })).not.toBeInTheDocument()
})

test('lets students change an application that was not reviewed yet', () => {
  server.isManagement = false
  server.data = { '/v2/applications': [application] }
  open()
  const section = screen.getByRole('region', { name: 'My applications' })
  expect(
    within(section).getByRole('link', { name: 'Edit the application for Test Generation' }),
  ).toHaveAttribute('href', '/edit-application/a1')
})

test('has no section for applications if staff never applied', () => {
  open()
  expect(screen.queryByRole('region', { name: 'My applications' })).not.toBeInTheDocument()
})

test('does not tell students that they have no applications before it is known', () => {
  server.isManagement = false
  server.slowUrl = '/v2/applications'
  open()
  const section = () => screen.getByRole('region', { name: 'My applications' })
  expect(within(section()).getByRole('status')).toHaveTextContent('Loading applications')
  expect(screen.queryByText('No applications yet')).not.toBeInTheDocument()

  answerNow()
  expect(within(section()).getByText('No applications yet')).toBeVisible()
})

test('shows staff no section for applications while it is not known whether there are any', () => {
  server.slowUrl = '/v2/applications'
  open()
  expect(screen.queryByRole('region', { name: 'My applications' })).not.toBeInTheDocument()
})

test('keeps the applications and the focus while they are sorted', async () => {
  server.isManagement = false
  server.data = { '/v2/applications': [application] }
  open()
  const table = screen.getByRole('table', { name: 'Applications' })
  server.slowUrl = '/v2/applications'
  const sort = within(table).getByRole('button', { name: 'Submitted' })
  await userEvent.click(sort)

  expect(server.waiting).toHaveLength(1)
  expect(table).toBeInTheDocument()
  expect(table).toHaveAttribute('aria-busy', 'true')
  expect(sort).toHaveFocus()
  answerNow()
  expect(table).toHaveAttribute('aria-busy', 'false')
  expect(sort).toHaveFocus()
})
