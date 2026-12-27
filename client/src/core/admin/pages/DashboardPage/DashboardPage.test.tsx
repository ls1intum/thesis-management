import { MemoryRouter } from 'react-router'
import { beforeEach, expect, test, vi } from 'vitest'
import { renderWithProviders, screen, userEvent, within } from '@/../test/render'
import DashboardPage from './DashboardPage'

type Params = Record<string, unknown>
const server = vi.hoisted(() => ({
  isManagement: true,
  data: {} as Record<string, unknown[]>,
  requests: [] as Array<{ url: string; params?: Record<string, unknown> }>,
}))

vi.mock('@/core/requests/request', () => ({
  doRequest: (
    url: string,
    { params }: { params?: Params },
    callback: (response: unknown) => void,
  ) => {
    server.requests.push({ url, params })
    const content = server.data[url] ?? []
    callback({
      ok: true,
      status: 200,
      data: url.endsWith('/tasks')
        ? content
        : { content, totalElements: content.length, totalPages: 1 },
    })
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
  renderWithProviders(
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
})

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
