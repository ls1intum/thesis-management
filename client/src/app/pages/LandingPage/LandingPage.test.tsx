import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, test, vi } from 'vitest'

const requestMock = vi.hoisted(() => ({ doRequest: vi.fn() }))
const notifyMock = vi.hoisted(() => ({ showSimpleError: vi.fn() }))

vi.mock('@/core/requests/request', () => requestMock)
vi.mock('@/core/utils/notification', () => notifyMock)
vi.mock('@/core/components/AuthenticatedFilePreview/AuthenticatedFilePreview', () => ({
  AuthenticatedFilePreview: ({ url }: { url: string }) => <div data-testid='preview'>{url}</div>,
}))
vi.mock('@/thesis/components/ThesisData/ThesisData', () => ({
  default: ({ thesis }: { thesis: { abstractText?: string } }) => <p>{thesis.abstractText}</p>,
}))

import { render, screen, userEvent, waitFor, within } from '@/../test/render'
import LandingPage from './LandingPage'

const person = (userId: string, firstName: string, lastName: string) => ({
  userId,
  firstName,
  lastName,
})

const group = {
  id: 'g1',
  name: 'Applied Software Engineering',
  abbreviation: 'ASE',
  description: 'We make software better.',
}

const topic = {
  topicId: 't1',
  title: 'Automated Code Review',
  state: 'OPEN',
  thesisTypes: ['BACHELOR', 'MASTER'],
  supervisors: [person('1', 'Grace', 'Hopper')],
  researchGroup: group,
}

const thesis = {
  thesisId: 'th1',
  title: 'Anomaly Detection',
  type: 'MASTER',
  abstractText: 'What the thesis is about.',
  students: [person('2', 'Ada', 'Lovelace')],
  supervisors: [person('1', 'Grace', 'Hopper')],
  researchGroup: group,
}

type Params = Record<string, string | number>
type Respond = (response: { ok: boolean; status: number; data: unknown }) => void

let topics: { content?: unknown[]; totalElements: number; totalPages: number }
let theses: { content?: unknown[]; totalElements: number; totalPages: number }

const requests = (url: string) =>
  requestMock.doRequest.mock.calls
    .filter(([requested]) => requested === url)
    .map(([, options]) => (options as { params: Params }).params)

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  topics = { content: [topic], totalElements: 1, totalPages: 1 }
  theses = { content: [thesis], totalElements: 1, totalPages: 1 }
  requestMock.doRequest.mockImplementation((url: string, _: unknown, respond: Respond) => {
    const data = {
      '/v2/research-groups/light': [group],
      '/v2/research-groups/g1': group,
      '/v2/topics': topics,
      '/v2/published-theses': theses,
    }[url]
    respond({ ok: true, status: 200, data })
    return () => undefined
  })
})

const open = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path='/' element={<LandingPage />} />
        <Route path='/supervisor/:supervisorName' element={<LandingPage />} />
        <Route path='/:researchGroupAbbreviation' element={<LandingPage />} />
      </Routes>
    </MemoryRouter>,
  )

describe('Open topics', () => {
  test('say what they are, where they are offered and by whom', () => {
    open('/')
    expect(screen.getByRole('heading', { level: 1, name: 'Find a thesis topic' })).toBeVisible()

    const card = screen.getByRole('listitem', { name: 'Automated Code Review' })
    expect(within(card).getByRole('link', { name: 'Automated Code Review' })).toHaveAttribute(
      'href',
      '/topics/t1',
    )
    expect(card).toHaveTextContent(
      'Bachelor Thesis or Master Thesis at Applied Software Engineering',
    )
    expect(card).toHaveTextContent('Grace Hopper')
    expect(
      within(card).getByRole('link', { name: 'Apply for Automated Code Review' }),
    ).toHaveAttribute('href', '/submit-application/t1')
  })

  test('lead to the website of the research group if it has one', () => {
    topics.content = [
      { ...topic, researchGroup: { ...group, websiteUrl: 'https://ase.example.org' } },
    ]
    open('/')
    const link = screen.getByRole('link', { name: 'Applied Software Engineering' })
    expect(link).toHaveAttribute('href', 'https://ase.example.org')
    expect(link).toHaveAttribute('target', '_blank')
  })

  test('can leave out types, supervisors and research group', () => {
    topics.content = [{ topicId: 't2', title: 'Anything', state: 'OPEN' }]
    open('/')
    expect(screen.getByRole('listitem', { name: 'Anything' })).toHaveTextContent('Any thesis type')
  })

  test('do not offer to apply while applications are paused', () => {
    topics.content = [{ ...topic, state: 'PAUSED' }]
    open('/')
    const card = screen.getByRole('listitem', { name: 'Automated Code Review' })
    expect(card).toHaveTextContent('Paused')
    expect(within(card).queryByRole('link', { name: /^Apply/ })).not.toBeInTheDocument()
  })

  test('start at the first page again when the search changes', async () => {
    topics = { content: [topic], totalElements: 30, totalPages: 3 }
    open('/')
    await userEvent.click(screen.getByRole('button', { name: /next/i }))
    expect(requests('/v2/topics').at(-1)).toMatchObject({ page: 1 })

    await userEvent.type(screen.getByRole('searchbox'), 'code')
    await waitFor(() =>
      expect(requests('/v2/topics').at(-1)).toMatchObject({ page: 0, search: 'code' }),
    )
  })

  test('say how to go on when nothing was found', () => {
    topics = { totalElements: 0, totalPages: 0 }
    open('/?search=nothing')
    expect(screen.getByText('No topics found')).toBeVisible()
    expect(screen.getByText('Change the search or remove a filter.')).toBeVisible()
  })

  test('of a research group without any do not ask to remove a filter', async () => {
    topics = { totalElements: 0, totalPages: 0 }
    theses = { totalElements: 0, totalPages: 0 }
    open('/ase')
    expect(screen.getByText('There are no open topics at the moment.')).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: 'Published theses' }))
    expect(screen.getByText('There are no published theses yet.')).toBeVisible()
  })

  test('of a research group have its name and description', () => {
    open('/ase')
    expect(
      screen.getByRole('heading', { level: 1, name: 'Applied Software Engineering' }),
    ).toBeVisible()
    expect(screen.getByText(/We make software better\./)).toBeVisible()
    expect(requests('/v2/topics')).toEqual([expect.objectContaining({ researchGroupIds: 'g1' })])
  })

  test('of all groups are shown if the address names an unknown group', () => {
    open('/unknown')
    expect(screen.getByRole('heading', { level: 1, name: 'Find a thesis topic' })).toBeVisible()
    expect(notifyMock.showSimpleError).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('listitem', { name: 'Automated Code Review' })).toBeVisible()
  })

  test('of one supervisor', () => {
    open('/supervisor/Grace%20Hopper')
    expect(
      screen.getByRole('heading', { level: 1, name: 'Topics supervised by Grace Hopper' }),
    ).toBeVisible()
    expect(requests('/v2/topics').at(-1)).toMatchObject({ supervisor: 'Grace Hopper' })
  })
})

describe('Published theses', () => {
  test('are one click away and keep the search', async () => {
    open('/?search=anomaly')
    await userEvent.click(screen.getByRole('button', { name: 'Published theses' }))

    expect(screen.getByRole('button', { name: 'Published theses' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(requests('/v2/published-theses').at(-1)).toMatchObject({ search: 'anomaly', page: 0 })
    const card = screen.getByRole('listitem', { name: 'Anomaly Detection' })
    expect(card).toHaveTextContent('Master Thesis by Ada Lovelace at Applied Software Engineering')
    expect(within(card).getByRole('link', { name: 'Download Anomaly Detection' })).toHaveAttribute(
      'href',
      expect.stringContaining('/api/v2/published-theses/th1/thesis'),
    )
  })

  test('open with their abstract and the file', async () => {
    open('/?view=published')
    await userEvent.click(screen.getByRole('button', { name: 'Anomaly Detection' }))

    const dialog = await screen.findByRole('dialog', { name: 'Anomaly Detection' })
    expect(dialog).toHaveTextContent('What the thesis is about.')
    expect(within(dialog).getByTestId('preview')).toHaveTextContent(
      '/v2/published-theses/th1/thesis',
    )
  })

  test('start at the first page again when a filter changes', async () => {
    theses = { content: [thesis], totalElements: 30, totalPages: 3 }
    open('/?view=published&types=MASTER')
    await userEvent.click(screen.getByRole('button', { name: /next/i }))
    expect(requests('/v2/published-theses').at(-1)).toMatchObject({ page: 1 })

    await userEvent.click(screen.getByRole('button', { name: 'Remove Master Thesis' }))
    expect(requests('/v2/published-theses').at(-1)).toMatchObject({ page: 0, types: '' })
  })
})

describe('List and grid', () => {
  const layoutOf = (list: string) =>
    screen.getByRole('list', { name: list }).getAttribute('data-layout')

  test('are both offered, for topics and for theses, and the choice is remembered', async () => {
    const { unmount } = open('/')
    expect(layoutOf('Topics')).toBe('list')

    await userEvent.click(screen.getByRole('button', { name: 'Grid' }))
    expect(layoutOf('Topics')).toBe('grid')
    expect(screen.getByRole('link', { name: 'Apply for Automated Code Review' })).toBeVisible()

    await userEvent.click(screen.getByRole('button', { name: 'Published theses' }))
    expect(layoutOf('Published theses')).toBe('grid')

    unmount()
    open('/')
    expect(layoutOf('Topics')).toBe('grid')

    await userEvent.click(screen.getByRole('button', { name: 'List' }))
    expect(layoutOf('Topics')).toBe('list')
  })

  test('are not offered on phones, where both look the same', () => {
    vi.spyOn(window, 'matchMedia').mockImplementation(
      (query) =>
        ({
          matches: query.includes('max-width'),
          media: query,
          addEventListener: () => {},
          removeEventListener: () => {},
        }) as unknown as MediaQueryList,
    )
    open('/')
    expect(screen.getByRole('list', { name: 'Topics' })).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Grid' })).not.toBeInTheDocument()
    vi.restoreAllMocks()
  })
})
