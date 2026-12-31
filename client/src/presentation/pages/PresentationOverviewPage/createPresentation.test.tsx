import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { act, render, screen, userEvent, waitFor } from '@/../test/render'
import PresentationOverviewPage from './PresentationOverviewPage'

interface IOptions {
  method: string
  params?: Record<string, unknown>
  data?: Record<string, unknown>
}
type Answer = { ok: boolean; status?: number; data?: unknown }

const server = vi.hoisted(() => ({
  answer: (_url: string, _options: IOptions): Answer => ({ ok: true, data: {} }),
  requests: [] as Array<{ url: string } & IOptions>,
}))
const showSimpleError = vi.hoisted(() => vi.fn())
const session = vi.hoisted(() => ({
  user: undefined as { userId: string; groups: string[] } | undefined,
  researchGroups: [] as object[],
}))

vi.mock('@/core/requests/request', () => ({
  doRequest: (url: string, options: IOptions, callback?: (response: Answer) => void) => {
    server.requests.push({ url, ...options })
    const answer = server.answer(url, options)
    if (!callback) {
      return Promise.resolve(answer)
    }
    callback(answer)
    return () => undefined
  },
}))
vi.mock('@/core/utils/notification', () => ({ showSimpleError, showSimpleSuccess: vi.fn() }))
vi.mock('@/core/hooks/authentication', () => ({
  useUser: () => session.user,
  useAuthenticationContext: () => session,
}))

const me = { userId: 'me', firstName: 'Ada', lastName: 'Lovelace' }
const SOFTWARE = { id: 'group-1', name: 'Software', abbreviation: 'SE' }
const HARDWARE = { id: 'group-2', name: 'Hardware', abbreviation: 'HW' }

const thesis = (id: string, changes: object = {}) => ({
  thesisId: id,
  title: `Thesis ${id}`,
  type: 'MASTER',
  state: 'WRITING',
  states: [{ state: 'WRITING' }],
  students: [me],
  researchGroup: SOFTWARE,
  abstractText: 'Abstract',
  ...changes,
})

let pages: Array<Array<ReturnType<typeof thesis>>>

const CREATE = { name: 'Create presentation draft' }
const thesesRequests = () => server.requests.filter(({ url }) => url === '/v2/theses')
const lists = () => server.requests.filter(({ url }) => url === '/v2/published-presentations')
const Address = () => {
  const { pathname, search } = useLocation()
  return <p>{`At ${pathname}${search}`}</p>
}

const renderPage = (address = '/presentations') =>
  render(
    <MemoryRouter initialEntries={[address]}>
      <Routes>
        <Route path='/presentations' element={<PresentationOverviewPage />} />
        <Route path='*' element={<Address />} />
      </Routes>
    </MemoryRouter>,
  )

/** Everything that follows from the answers of the server has happened. */
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)))

const openDialog = async () => userEvent.click(await screen.findByRole('button', CREATE))

const fillIn = async (date: string) => {
  await userEvent.type(await screen.findByRole('textbox', { name: 'Location' }), 'Room 1')
  await userEvent.click(screen.getByRole('combobox', { name: 'Language' }))
  await userEvent.click(await screen.findByRole('option', { name: 'English' }))
  const field = screen.getByRole('combobox', { name: 'Date and time' })
  await userEvent.type(field, date)
  await userEvent.tab()
}

describe('Creating a presentation from the overview', () => {
  beforeEach(() => {
    showSimpleError.mockClear()
    server.requests.length = 0
    session.user = { userId: 'me', groups: ['student'] }
    session.researchGroups = [HARDWARE, SOFTWARE]
    pages = [[thesis('a')]]
    server.answer = (url, { method, params }) => {
      if (url === '/v2/theses') {
        return {
          ok: true,
          data: { content: pages[Number(params?.page)], totalPages: pages.length },
        }
      }
      const found = pages.flat().find(({ thesisId }) => url === `/v2/theses/${thesisId}`)
      return { ok: true, data: method === 'GET' && found ? found : {} }
    }
  })

  test('is not offered without a fitting thesis, and says nothing about it', async () => {
    pages = [
      [
        thesis('proposal', { state: 'PROPOSAL', states: [{ state: 'PROPOSAL' }] }),
        thesis('foreign', { students: [] }),
        thesis('disabled', { researchGroup: HARDWARE }),
      ],
    ]
    session.researchGroups = [SOFTWARE, { ...HARDWARE, presentationsEnabled: false }]
    renderPage()
    await waitFor(() => expect(thesesRequests()).toHaveLength(1))
    await settle()
    expect(screen.queryByRole('button', CREATE)).not.toBeInTheDocument()
    expect(showSimpleError).not.toHaveBeenCalled()
  })

  test('does not ask for theses without a user', () => {
    session.user = undefined
    renderPage()
    expect(thesesRequests()).toHaveLength(0)
    expect(screen.queryByRole('button', CREATE)).not.toBeInTheDocument()
  })

  test('shows no error if the theses cannot be loaded', async () => {
    const { answer } = server
    server.answer = (url, options) =>
      url === '/v2/theses' ? { ok: false, status: 500 } : answer(url, options)
    renderPage()
    await waitFor(() => expect(thesesRequests()).toHaveLength(1))
    await settle()
    expect(showSimpleError).not.toHaveBeenCalled()
    expect(screen.queryByRole('button', CREATE)).not.toBeInTheDocument()
  })

  test('offers the theses of all pages and asks for one first', async () => {
    pages = [[thesis('b')], [thesis('a', { abstractText: undefined })]]
    renderPage()
    await openDialog()
    expect(thesesRequests().map(({ params }) => params?.page)).toEqual([0, 1])
    expect(screen.queryByRole('textbox', { name: 'Location' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Create draft' })).not.toBeInTheDocument()

    const field = screen.getByRole('combobox', { name: 'Thesis' })
    await userEvent.click(field)
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Thesis aAda Lovelace',
      'Thesis bAda Lovelace',
    ])
    await userEvent.click(screen.getByRole('option', { name: /Thesis a/ }))
    expect(await screen.findByText(/The thesis has no abstract yet/)).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Create draft' })).not.toBeInTheDocument()

    await userEvent.click(field)
    await userEvent.click(await screen.findByRole('option', { name: /Thesis b/ }))
    expect(await screen.findByRole('textbox', { name: 'Location' })).toBeVisible()
  })

  /** The list of the group contains the new draft, unless it is on another page. */
  const listDraft = (scheduledAt: string) => {
    const { answer } = server
    server.answer = (url, options) =>
      url === '/v2/published-presentations' && options.params?.researchGroupId === 'group-1'
        ? {
            ok: true,
            data: {
              content: [
                {
                  presentationId: 'p1',
                  thesisId: 'a',
                  state: 'DRAFTED',
                  type: 'INTERMEDIATE',
                  visibility: 'PUBLIC',
                  language: 'ENGLISH',
                  location: 'Room 1',
                  scheduledAt,
                  thesis: thesis('a'),
                },
              ],
              totalElements: 51,
              totalPages: 2,
            },
          }
        : answer(url, options)
  }

  test('chooses the only thesis and shows the new draft in the list of its group', async () => {
    listDraft(new Date(2090, 0, 7, 9).toISOString())
    renderPage('/presentations?period=past')
    expect(lists().at(-1)?.params).toMatchObject({ past: true, researchGroupId: 'group-2' })
    await openDialog()
    expect(screen.getByRole('combobox', { name: 'Thesis' })).toHaveValue('Thesis a')

    await fillIn('2090-01-07 09:00')
    await userEvent.click(screen.getByRole('button', { name: 'Create draft' }))

    await waitFor(() =>
      expect(lists().at(-1)?.params).toMatchObject({
        includeDrafts: true,
        researchGroupId: 'group-1',
      }),
    )
    expect(server.requests.find(({ method }) => method === 'POST')).toMatchObject({
      url: '/v2/theses/a/presentations',
      data: { location: 'Room 1', visibility: 'PUBLIC' },
    })
    await settle()
    expect(screen.getByText('Room 1')).toBeVisible()
    expect(screen.queryByText(/^At /)).not.toBeInTheDocument()
  })

  test('opens the thesis if the draft is on another page of the list', async () => {
    // Another presentation of the same thesis is not the new draft
    listDraft(new Date(2089, 0, 7, 9).toISOString())
    renderPage()
    await openDialog()
    await fillIn('2090-01-07 09:00')
    await userEvent.click(screen.getByRole('button', { name: 'Create draft' }))
    expect(await screen.findByText('At /theses/a?phase=presentation')).toBeVisible()
  })

  test('opens the thesis if the draft is private and therefore not listed', async () => {
    renderPage()
    await openDialog()
    await fillIn('2090-01-07 09:00')
    await userEvent.click(screen.getByRole('radio', { name: /Private/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Create draft' }))
    expect(await screen.findByText('At /theses/a?phase=presentation')).toBeVisible()
  })
})
