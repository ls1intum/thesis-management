import { beforeEach, describe, expect, test, vi } from 'vitest'
import { MemoryRouter } from 'react-router'
import { render, screen, userEvent, waitFor, within } from '@/../test/render'
import PresentationOverviewPage from './PresentationOverviewPage'

const doRequest = vi.hoisted(() => vi.fn())

vi.mock('@/core/requests/request', () => ({ doRequest }))
vi.mock('@/core/utils/notification', () => ({ showSimpleError: vi.fn() }))
vi.mock('@/core/hooks/authentication', () => ({
  useUser: () => undefined,
  useAuthenticationContext: () => ({ researchGroups }),
}))

const GROUPS: {
  id: string
  name: string
  abbreviation: string
  presentationsEnabled?: boolean
}[] = [
  { id: 'group-1', name: 'Software', abbreviation: 'SE' },
  { id: 'group-2', name: 'Hardware', abbreviation: 'HW' },
]

let researchGroups: typeof GROUPS
let isServerDown: boolean

const renderPage = (address = '/presentations') =>
  render(
    <MemoryRouter initialEntries={[address]}>
      <PresentationOverviewPage />
    </MemoryRouter>,
  )

describe('PresentationOverviewPage', () => {
  beforeEach(() => {
    isServerDown = true
    doRequest.mockImplementation(
      (_url: string, _options: object, done: (response: object) => void) => {
        done(isServerDown ? { ok: false, status: 500 } : { ok: true, data: {} })
        return () => undefined
      },
    )
  })

  test.each([
    ['of a group', GROUPS],
    ['of all groups', []],
  ])('says that the presentations %s could not be loaded and tries again', async (_, groups) => {
    researchGroups = groups
    renderPage()
    expect(screen.getByText('The presentations could not be loaded')).toBeVisible()
    expect(screen.queryByText('Loading presentations')).not.toBeInTheDocument()

    isServerDown = false
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(screen.getByText('No presentations planned')).toBeVisible()
  })

  test('loads the presentations of another group after a failure', async () => {
    researchGroups = GROUPS
    renderPage()
    isServerDown = false
    await userEvent.click(screen.getByRole('tab', { name: 'Hardware' }))
    expect(screen.getByText('No presentations planned')).toBeVisible()
  })

  test('leaves out groups that have no presentations', () => {
    isServerDown = false
    researchGroups = [{ ...GROUPS[0], presentationsEnabled: false }, GROUPS[1]]
    renderPage()
    expect(screen.queryByRole('tab')).not.toBeInTheDocument()
    expect(doRequest.mock.lastCall?.[1].params).toMatchObject({ researchGroupId: 'group-2' })
  })

  describe('for the past', () => {
    const past = (id: string, scheduledAt: string) => ({
      presentationId: id,
      scheduledAt,
      state: 'SCHEDULED',
      type: 'FINAL',
      visibility: 'PUBLIC',
      thesis: { thesisId: `thesis-${id}`, title: `Thesis ${id}`, students: [], supervisors: [] },
    })
    let totalPages: number
    const lastParams = () => doRequest.mock.lastCall?.[1].params

    beforeEach(() => {
      researchGroups = GROUPS
      totalPages = 3
      doRequest.mockImplementation(
        (_url: string, options: { params: { past?: boolean } }, done: (r: object) => void) => {
          const content = options.params.past
            ? [
                past('new', '2025-03-04T10:00:00Z'),
                past('early', '2025-03-04T08:00:00Z'),
                past('old', '2025-02-03T10:00:00Z'),
              ]
            : []
          done({
            ok: true,
            data: { content, totalElements: options.params.past ? 120 : 0, totalPages },
          })
          return () => undefined
        },
      )
    })

    test('shows the newest ones first, without drafts', async () => {
      renderPage()
      expect(lastParams()).toMatchObject({ includeDrafts: true })
      expect(lastParams()).not.toHaveProperty('past')

      await userEvent.click(screen.getByRole('button', { name: 'Past' }))

      expect(lastParams()).toMatchObject({ past: true, sortOrder: 'desc', page: 0 })
      expect(lastParams()).not.toHaveProperty('includeDrafts')
      expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual([
        'Thesis new',
        'Thesis early',
        'Thesis old',
      ])
    })

    test('starts the calendar with the month of the newest one', () => {
      renderPage('/presentations?period=past')
      expect(screen.getByText('March 2025')).toBeVisible()
      expect(screen.getByText(/Only shows the presentations on this page/)).toBeVisible()
    })

    test('goes to the last page if the shown one is gone', async () => {
      renderPage('/presentations?period=past')
      const pages = screen.getByRole('navigation', { name: 'Pages of the presentations' })
      totalPages = 1
      await userEvent.click(within(pages).getByRole('button', { name: /2/ }))
      await waitFor(() => expect(lastParams()).toMatchObject({ page: 0 }))
      expect(screen.getByRole('link', { name: 'Thesis new' })).toBeVisible()
    })

    test('starts another group with its first page', async () => {
      renderPage('/presentations?period=past')
      const pages = screen.getByRole('navigation', { name: 'Pages of the presentations' })
      await userEvent.click(within(pages).getByRole('button', { name: /2/ }))
      await waitFor(() => expect(lastParams()).toMatchObject({ page: 1 }))

      await userEvent.click(screen.getByRole('tab', { name: 'Hardware' }))
      expect(lastParams()).toMatchObject({ page: 0, past: true, researchGroupId: 'group-2' })
    })
  })
})
