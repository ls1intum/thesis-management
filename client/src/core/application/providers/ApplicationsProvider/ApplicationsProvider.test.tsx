import type { ComponentProps } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, userEvent, waitFor } from '@/../test/render'
import { ApplicationState } from '@/core/application/requests/responses/application'
import ApplicationsProvider from './ApplicationsProvider'
import { useApplicationsContext } from './hooks'

type Params = Record<string, unknown>
interface IRequest {
  params: Params
  answer: (applicationIds: string[]) => void
}
const server = vi.hoisted(() => ({ requests: [] as IRequest[] }))

vi.mock('@/core/requests/request', () => ({
  doRequest: (
    url: string,
    { params }: { params: Params },
    respond: (response: unknown) => void,
  ) => {
    let cancelled = false
    const send = (content: unknown[]) =>
      !cancelled &&
      respond({ ok: true, status: 200, data: { content, totalElements: content.length } })

    if (url === '/v2/topics') {
      send([
        { topicId: 't1', title: 'Mine', supervisors: [{ userId: 'me' }] },
        { topicId: 't2', title: 'Of somebody else', supervisors: [{ userId: 'other' }] },
      ])
    } else {
      server.requests.push({
        params,
        answer: (ids) => act(() => void send(ids.map((applicationId) => ({ applicationId })))),
      })
    }
    return () => {
      cancelled = true
    }
  },
}))
vi.mock('@/core/hooks/authentication', () => ({
  useManagementAccess: () => true,
  useLoggedInUser: () => ({ userId: 'me' }),
}))

const lastRequest = () => server.requests.at(-1) as IRequest

const Content = () => {
  const { applications, isLoading, setFilters, setSort } = useApplicationsContext()
  return (
    <>
      <p>
        {applications?.content?.map(({ applicationId }) => applicationId).join() ?? 'none'}
        {isLoading && ', loading'}
      </p>
      <button
        type='button'
        onClick={() =>
          setFilters({
            search: 'Ada',
            states: [ApplicationState.REJECTED, ApplicationState.ACCEPTED],
            types: ['BACHELOR', 'MASTER'],
            topics: ['t2'],
            includeSuggestedTopics: false,
          })
        }
      >
        Filter
      </button>
      <button type='button' onClick={() => setSort({ column: 'createdAt', direction: 'asc' })}>
        Sort
      </button>
    </>
  )
}

const open = (props: Partial<ComponentProps<typeof ApplicationsProvider>> = {}) =>
  render(
    <ApplicationsProvider limit={10} {...props}>
      <Content />
    </ApplicationsProvider>,
  )

beforeEach(() => {
  server.requests = []
})

describe('The request for the list', () => {
  it('starts with the own topics', () => {
    open({
      fetchAll: true,
      showOnlyAssignedTopics: true,
      defaultStates: [ApplicationState.NOT_ASSESSED],
    })
    expect(server.requests).toHaveLength(1)
    // The names are those of `ApplicationController.getApplications`, which ignores all others
    expect(lastRequest().params).toEqual({
      fetchAll: 'true',
      previous: '',
      search: '',
      state: 'NOT_ASSESSED',
      types: '',
      topic: 't1',
      includeSuggestedTopics: 'true',
      limit: 10,
      page: 0,
      sortBy: 'createdAt',
      sortOrder: 'desc',
    })
  })

  it('contains every filter', async () => {
    open({ fetchAll: true })
    await userEvent.click(screen.getByRole('button', { name: 'Filter' }))
    await waitFor(() =>
      expect(lastRequest().params).toMatchObject({
        search: 'Ada',
        state: 'REJECTED,ACCEPTED',
        types: 'BACHELOR,MASTER',
        topic: 't2',
        includeSuggestedTopics: 'false',
      }),
    )
  })

  it('for one student leaves out the other filters', () => {
    open({ fetchAll: true, studentFilter: 's1', defaultStates: [ApplicationState.NOT_ASSESSED] })
    expect(lastRequest().params).toMatchObject({ student: 's1', includeSuggestedTopics: 'true' })
    for (const name of ['search', 'state', 'types', 'topic']) {
      expect(lastRequest().params).not.toHaveProperty(name)
    }
  })
})

describe('While a request is running', () => {
  it('the previous applications stay', async () => {
    open()
    lastRequest().answer(['a1', 'a2'])
    expect(screen.getByText('a1,a2')).toBeVisible()

    await userEvent.click(screen.getByRole('button', { name: 'Sort' }))
    expect(screen.getByText('a1,a2, loading')).toBeVisible()

    lastRequest().answer(['a2', 'a1'])
    expect(screen.getByText('a2,a1')).toBeVisible()
  })

  it('nobody reads that there are no applications', () => {
    open({ hideIfEmpty: true, emptyComponent: 'No applications yet' })
    expect(screen.queryByText('No applications yet')).not.toBeInTheDocument()
    expect(screen.getByText('none, loading')).toBeVisible()

    lastRequest().answer([])
    expect(screen.getByText('No applications yet')).toBeVisible()
  })

  it('there is nothing to see where nothing would be shown without applications', () => {
    const { container } = open({ hideIfEmpty: true })
    expect(container).toBeEmptyDOMElement()

    lastRequest().answer(['a1'])
    expect(screen.getByText('a1')).toBeVisible()
  })
})
