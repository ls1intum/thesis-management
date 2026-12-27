import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, userEvent, waitFor, within } from '@/../test/render'
import ReviewApplicationPage from './ReviewApplicationPage'

interface IOptions {
  method: string
  params?: { page: number; limit: number }
}
type Respond = (response: unknown) => void

const server = vi.hoisted(() => ({
  applications: [] as Array<{ applicationId: string }>,
  /** Applications that exist but are not in the list, such as those that are decided already. */
  others: [] as Array<{ applicationId: string }>,
  /** Requests for the list wait until they are released. */
  isSlow: false,
  waiting: [] as Array<() => void>,
  changes: [] as string[],
}))

vi.mock('@/core/requests/request', () => ({
  doRequest: (url: string, { method, params }: IOptions, respond?: Respond) => {
    const id = url.split('/')[3]

    if (!respond) {
      server.changes.push(`${method} ${url}`)
      if (method === 'DELETE') {
        server.applications = server.applications.filter((x) => x.applicationId !== id)
      }
      return Promise.resolve({ ok: true, status: 200, data: [] })
    }

    let cancelled = false
    const answer = (data: unknown) =>
      !cancelled && respond({ ok: data !== undefined, status: data ? 200 : 404, data })

    if (url === '/v2/topics') {
      answer({ content: [], totalElements: 0 })
    } else if (id) {
      answer([...server.applications, ...server.others].find((x) => x.applicationId === id))
    } else if (params) {
      const { page, limit } = params
      const sendPage = () =>
        answer({
          content: server.applications.slice(page * limit, (page + 1) * limit),
          totalElements: server.applications.length,
          last: (page + 1) * limit >= server.applications.length,
        })
      if (server.isSlow) {
        server.waiting.push(sendPage)
      } else {
        sendPage()
      }
    }

    return () => {
      cancelled = true
    }
  },
}))
vi.mock('@/core/hooks/authentication', async (original) => ({
  ...(await original<object>()),
  useManagementAccess: () => true,
  useHasGroupAccess: () => true,
  useLoggedInUser: () => ({ userId: 'me', groups: [] }),
}))
vi.mock('@/core/utils/notification', () => ({
  showSimpleError: vi.fn(),
  showSimpleSuccess: vi.fn(),
}))

const buildApplication = (number: number) => ({
  applicationId: `a${number}`,
  user: {
    userId: `s${number}`,
    firstName: 'Student',
    lastName: `${number}`,
    studyDegree: 'MASTER',
  },
  thesisTitle: `Idea ${number}`,
  state: 'NOT_ASSESSED',
  createdAt: '2026-12-01T10:00:00Z',
})

const open = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path='/applications/:applicationId?' element={<ReviewApplicationPage />} />
      </Routes>
    </MemoryRouter>,
  )

const applicant = () => screen.queryByRole('heading', { level: 2 })?.textContent
const list = () => screen.getByRole('list', { name: 'Applications' })
const entries = () =>
  within(list())
    .getAllByRole('button')
    .map((entry) => entry.textContent)
const click = (name: string) => userEvent.click(screen.getByRole('button', { name }))

afterEach(() => vi.unstubAllGlobals())

beforeEach(() => {
  server.applications = Array.from({ length: 11 }, (_, index) => buildApplication(index + 1))
  server.others = []
  server.isSlow = false
  server.waiting = []
  server.changes = []
})

describe('A link to an application', () => {
  it('shows it although it is not on the current page of the list, and the list keeps working', async () => {
    server.others = [buildApplication(99)]
    open('/applications/a99')

    expect(applicant()).toBe('Student 99')
    expect(entries()).toHaveLength(10)
    expect(screen.queryByText(/^\d+ of 11$/)).not.toBeInTheDocument()

    await click('Next application')
    expect(applicant()).toBe('Student 1')
    expect(screen.getByText('1 of 11')).toBeVisible()
  })

  it('says so if the application does not exist, and still shows the list', () => {
    open('/applications/a99')
    expect(screen.getByText('Choose an application from the list.')).toBeVisible()
    expect(entries()).toHaveLength(10)
  })
})

describe('While the next page of the list is loading', () => {
  const goToNextPage = async () => {
    open('/applications/a10')
    server.isSlow = true
    await click('Next application')
  }
  const answer = () => act(() => server.waiting.splice(0).forEach((send) => send()))

  it.each([
    ['Accept…', 'dialog', 'Student 10'],
    ['Reject…', 'dialog', 'Student 10'],
    ['Delete application', 'alertdialog', 'Student 10'],
  ])('"%s" stays with the student it was opened for', async (button, role, student) => {
    await goToNextPage()
    await click(button)
    expect(await screen.findByRole(role)).toHaveTextContent(student)

    answer()
    expect(await screen.findByRole(role)).toHaveTextContent(student)
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole(role)).not.toBeInTheDocument())

    expect(applicant()).toBe(student)
    await click('Next application')
    expect(applicant()).toBe('Student 11')
  })

  it('rejects the student whose application was open', async () => {
    await goToNextPage()
    await click('Reject…')
    await screen.findByRole('dialog')
    answer()
    await click('Reject application')
    expect(server.changes).toEqual(['PUT /v2/applications/a10/reject'])
  })

  it('the list stays, and another choice in it counts', async () => {
    await goToNextPage()
    expect(list()).toHaveAttribute('aria-busy', 'true')
    await userEvent.click(within(list()).getByRole('button', { name: /^Student 3/ }))
    answer()
    expect(applicant()).toBe('Student 3')
    expect(entries()).toHaveLength(1)
  })

  it('opens the first application of that page', async () => {
    await goToNextPage()
    expect(applicant()).toBe('Student 10')
    answer()
    expect(applicant()).toBe('Student 11')
    expect(screen.getByText('11 of 11')).toBeVisible()
  })
})

describe('Deleting an application', () => {
  const remove = async () => {
    await click('Delete application')
    const question = await screen.findByRole('alertdialog')
    await userEvent.click(within(question).getByRole('button', { name: 'Delete application' }))
    await waitFor(() => expect(applicant()).toBeUndefined())
  }

  it('fills the page up again', async () => {
    open('/applications/a1')
    await remove()
    expect(entries()).toHaveLength(10)
    expect(entries()[0]).toContain('Student 2')
    expect(screen.getByText('10 applications')).toBeVisible()
  })

  it.each([
    ['wide', false],
    ['small', true],
  ])('moves the focus to the next application of the list on a %s screen', async (_, isSmall) => {
    vi.stubGlobal('matchMedia', () => ({
      matches: isSmall,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }))
    open('/applications/a1')
    await remove()
    await waitFor(() =>
      expect(within(list()).getByRole('button', { name: /^Student 2/ })).toHaveFocus(),
    )
  })

  it('goes to the page before if it was the only one on the last page', async () => {
    open('/applications')
    await click('2')
    expect(applicant()).toBe('Student 11')
    await remove()
    expect(entries()).toHaveLength(10)
  })
})
