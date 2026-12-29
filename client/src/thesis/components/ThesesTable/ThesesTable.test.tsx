import type { ComponentProps } from 'react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router'
import { render, screen, userEvent, waitFor, within } from '@/../test/render'
import ThesesProvider from '@/thesis/providers/ThesesProvider/ThesesProvider'
import type { IThesisOverview } from '@/thesis/requests/responses/thesis'
import { ThesisState } from '@/thesis/requests/responses/thesis'
import ThesesFilters from '../ThesesFilters/ThesesFilters'
import ThesesTable from './ThesesTable'

type Params = Record<string, unknown>
const server = vi.hoisted(() => ({
  requests: [] as Array<Record<string, unknown>>,
  respond: vi.fn(),
}))
vi.mock('@/core/requests/request', () => ({
  doRequest: (_url: string, options: { params: Params }, callback: (response: unknown) => void) => {
    server.requests.push(options.params)
    callback(server.respond(options.params))
    return () => undefined
  },
}))

const person = (firstName: string) => ({
  userId: firstName,
  firstName,
  lastName: 'User',
  avatar: null,
})

const thesis = (id: number, extra: Partial<IThesisOverview> = {}): IThesisOverview => ({
  thesisId: `t${id}`,
  title: `Thesis ${id}`,
  type: 'MASTER',
  state: ThesisState.WRITING,
  startDate: '2020-01-01T12:00:00Z',
  endDate: '2020-07-01T12:00:00Z',
  createdAt: '2020-01-01T12:00:00Z',
  students: [person('Ada')],
  supervisors: [person('Grace')],
  ...extra,
})

const respondWith = (theses: IThesisOverview[], totalElements = theses.length) =>
  server.respond.mockReturnValue({
    ok: true,
    status: 200,
    data: { content: theses, totalElements, totalPages: 1 },
  })

const open = (props: Partial<ComponentProps<typeof ThesesTable>> = {}, withFilters = false) =>
  render(
    <MemoryRouter initialEntries={['/theses']}>
      <Routes>
        <Route
          path='/theses'
          element={
            <ThesesProvider limit={20}>
              {withFilters && <ThesesFilters />}
              <ThesesTable columns={['title', 'students', 'state', 'deadline']} {...props} />
            </ThesesProvider>
          }
        />
        <Route path='/theses/:id' element={<p>Page of a thesis</p>} />
      </Routes>
    </MemoryRouter>,
  )

const rows = () => screen.getAllByRole('row').slice(1)
const lastRequest = () => server.requests.at(-1)

beforeEach(() => {
  server.requests.length = 0
  vi.clearAllMocks()
})

describe('The list of theses', () => {
  test('shows thesis, type, people, state and deadline', () => {
    respondWith([
      thesis(1),
      thesis(2, { startDate: null, endDate: null, state: ThesisState.PROPOSAL }),
      thesis(3, { state: ThesisState.GRADED }),
      thesis(4, { endDate: null }),
      thesis(5, { state: ThesisState.SUBMITTED, endDate: '2999-07-01T12:00:00Z' }),
    ])
    open()

    expect(within(rows()[0]).getByRole('link', { name: 'Thesis 1' })).toHaveAttribute(
      'href',
      '/theses/t1',
    )
    expect(rows()[0]).toHaveTextContent(
      /Master Thesis.*Ada User.*Writing.*2020-07-01.*days overdue/,
    )
    expect(within(rows()[0]).getByRole('progressbar', { name: 'Time used' })).toBeVisible()
    expect(rows()[1]).toHaveTextContent(/Proposal.*No dates set/)
    // The deadline is met, so it does not have to look like a problem
    expect(rows()[2]).toHaveTextContent(/Graded.*Ended 2020-07-01$/)
    expect(rows()[3]).toHaveTextContent(/No end date/)
    // Submitted early: the deadline is still ahead, so nothing has ended
    expect(rows()[4]).toHaveTextContent(/Submitted2999-07-01$/)
  })

  test('opens a thesis with a click anywhere on its row', async () => {
    respondWith([thesis(1)])
    open()
    await userEvent.click(within(rows()[0]).getByText('Writing'))
    expect(await screen.findByText('Page of a thesis')).toBeVisible()
  })

  test('is sorted by the server', async () => {
    respondWith([thesis(1)])
    open()
    await userEvent.click(screen.getByRole('button', { name: /Deadline/ }))
    expect(lastRequest()).toMatchObject({ sortBy: 'endDate', sortOrder: 'asc', page: 0 })
  })

  test('can start with the first theses', async () => {
    respondWith(Array.from({ length: 12 }, (_, index) => thesis(index + 1)))
    open({ shortLength: 10 })
    expect(rows()).toHaveLength(10)

    await userEvent.click(screen.getByRole('button', { name: 'Show all 12 theses' }))
    expect(rows()).toHaveLength(12)
    expect(screen.getByRole('link', { name: 'Thesis 11' })).toHaveFocus()
  })

  test('says so if there are no theses', () => {
    respondWith([])
    open()
    expect(screen.getByText('No theses to show')).toBeVisible()
  })
})

describe('The filters of the list', () => {
  test('search after a pause and start on the first page', async () => {
    respondWith([thesis(1)], 50)
    open({}, true)
    await userEvent.click(screen.getByRole('button', { name: /next page/i }))
    expect(lastRequest()).toMatchObject({ page: 1 })

    await userEvent.type(screen.getByRole('searchbox', { name: 'Search theses' }), 'code')
    await waitFor(() => expect(lastRequest()).toMatchObject({ search: 'code', page: 0 }))
  })

  test('limit the list to states and types, and can be removed', async () => {
    respondWith([thesis(1)])
    open({}, true)
    await userEvent.click(screen.getByRole('combobox', { name: 'State' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Proposal' }))
    await userEvent.keyboard('{Escape}')
    await userEvent.click(screen.getByRole('combobox', { name: 'Thesis type' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Bachelor Thesis' }))
    expect(lastRequest()).toMatchObject({ state: 'PROPOSAL', type: 'BACHELOR' })

    await userEvent.keyboard('{Escape}')
    await userEvent.click(screen.getByRole('combobox', { name: 'State' }))
    await userEvent.click(await screen.findByRole('option', { name: 'All' }))
    expect(lastRequest()).toMatchObject({ state: '', type: 'BACHELOR' })
  })
})
