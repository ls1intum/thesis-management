import { useEffect, useState } from 'react'
import { MemoryRouter, useLocation } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const requestMock = vi.hoisted(() => ({ doRequest: vi.fn() }))
const notifyMock = vi.hoisted(() => ({ showSimpleError: vi.fn(), showSimpleSuccess: vi.fn() }))

vi.mock('@/core/requests/request', () => requestMock)
vi.mock('@/core/utils/notification', () => notifyMock)

import { render, screen, userEvent, waitFor, within } from '@/../test/render'
import { formatDateTime } from '@/core/utils/format'
import type { ITopicsContext } from '@/core/topic/providers/TopicsProvider/context'
import { TopicsContext } from '@/core/topic/providers/TopicsProvider/context'
import type { ITopicOverview } from '@/core/topic/requests/responses/topic'
import { TopicState } from '@/core/topic/requests/responses/topic'
import { TopicList } from './TopicList'

const person = (userId: string, firstName: string, lastName: string) => ({
  userId,
  firstName,
  lastName,
  avatar: null,
})

const topic: ITopicOverview = {
  topicId: 'topic-1',
  title: 'Automated Code Review',
  state: TopicState.OPEN,
  thesisTypes: ['MASTER'],
  createdAt: '2026-12-01T10:00:00Z',
  applicationDeadline: null,
  examiners: [person('1', 'Ada', 'Lovelace')],
  supervisors: [person('2', 'Grace', 'Hopper'), person('3', 'Alan', 'Turing')],
}

let path = ''
const LocationProbe = () => {
  const { pathname } = useLocation()
  useEffect(() => {
    path = pathname
  }, [pathname])
  return null
}
const currentPath = () => path

const setPage = vi.fn()
const updateTopic = vi.fn()

const List = (props: { context: Partial<ITopicsContext>; onEdit: (topicId: string) => void }) => {
  const [filters, setFilters] = useState({})
  return (
    <TopicsContext
      value={{
        topics: undefined,
        filters,
        setFilters,
        page: 0,
        setPage,
        limit: 20,
        updateTopic,
        addTopic: vi.fn(),
        isLoading: false,
        ...props.context,
      }}
    >
      <TopicList onEdit={props.onEdit} />
    </TopicsContext>
  )
}

const pageOf = (content: ITopicOverview[] | undefined, totalElements = content?.length ?? 0) =>
  ({
    content,
    totalElements,
    totalPages: Math.ceil(totalElements / 20),
    last: true,
    pageNumber: 0,
    pageSize: 20,
  }) as ITopicsContext['topics']

const renderList = (
  topics: ITopicOverview[] | undefined,
  onEdit = vi.fn(),
  context: Partial<ITopicsContext> = {},
) =>
  render(
    <MemoryRouter initialEntries={['/topics']}>
      <LocationProbe />
      <List context={{ topics: pageOf(topics), ...context }} onEdit={onEdit} />
    </MemoryRouter>,
  )

const openMenu = async () => {
  await userEvent.click(screen.getByRole('button', { name: `More actions for ${topic.title}` }))
  await screen.findByRole('menu')
}

describe('TopicList', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('shows what identifies a topic and links to it', async () => {
    renderList([topic])
    const row = screen.getByRole('row', { name: /Automated Code Review/ })
    for (const text of [
      'Ada Lovelace',
      'Grace Hopper',
      'Alan Turing',
      formatDateTime(topic.createdAt),
    ]) {
      expect(within(row).getByText(text)).toBeVisible()
    }
    expect(within(row).queryByText('Open')).toBeNull()

    await userEvent.click(screen.getByRole('link', { name: topic.title }))
    expect(currentPath()).toBe('/topics/topic-1')
  })

  it('opens a topic with a click anywhere in its row', async () => {
    renderList([topic])
    await userEvent.click(screen.getByRole('cell', { name: formatDateTime(topic.createdAt) }))
    expect(currentPath()).toBe('/topics/topic-1')
  })

  it('accepts topics without people and thesis types', () => {
    const { thesisTypes: _types, ...bare } = topic
    renderList([
      { ...bare, examiners: undefined, supervisors: undefined } as unknown as ITopicOverview,
    ])
    expect(screen.getByRole('link', { name: topic.title })).toBeVisible()
    expect(screen.getByText('Any thesis type')).toBeVisible()
  })

  it('marks a paused topic', () => {
    renderList([{ ...topic, state: TopicState.PAUSED }])
    expect(screen.getByText('Paused')).toBeVisible()
  })

  it('marks a paused topic and shows when it resumes', () => {
    renderList([
      { ...topic, state: TopicState.PAUSED, applicationsResumeAt: '2027-01-15T12:00:00Z' },
    ])
    expect(screen.getByText('Paused, resumes 2027-01-15')).toBeVisible()
  })

  it('offers no actions for a closed topic', () => {
    renderList([{ ...topic, state: TopicState.CLOSED }])
    expect(screen.queryByRole('button', { name: /edit|more actions/i })).toBeNull()
  })

  it('edits a topic without opening it', async () => {
    const onEdit = vi.fn()
    renderList([topic], onEdit)
    await userEvent.click(screen.getByRole('button', { name: `Edit ${topic.title}` }))
    expect(onEdit).toHaveBeenCalledWith(topic.topicId)
    expect(currentPath()).toBe('/topics')
  })

  it('offers pause and close in the menu of an open topic', async () => {
    renderList([topic])
    await openMenu()
    expect(screen.getByRole('menuitem', { name: 'Pause applications' })).toBeVisible()
    expect(screen.getByRole('menuitem', { name: 'Close topic' })).toBeVisible()
  })

  it.each([
    [TopicState.DRAFT, 'Close draft'],
    [TopicState.EXPIRED, 'Close topic'],
  ])('offers only to close a topic in state %s', async (state, action) => {
    renderList([{ ...topic, state }])
    await openMenu()
    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([action])
  })

  it('opens the pause dialog from the menu', async () => {
    renderList([topic])
    await openMenu()
    await userEvent.click(screen.getByRole('menuitem', { name: 'Pause applications' }))
    expect(await screen.findByRole('dialog', { name: 'Pause applications' })).toBeVisible()
    expect(requestMock.doRequest).not.toHaveBeenCalled()

    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(screen.getByRole('button', { name: `More actions for ${topic.title}` })).toHaveFocus()
  })

  it('closes a topic after a confirmation and updates the list', async () => {
    const closed = { ...topic, state: TopicState.CLOSED }
    requestMock.doRequest.mockResolvedValueOnce({ ok: true, status: 200, data: closed })
    renderList([topic])
    await openMenu()
    await userEvent.click(screen.getByRole('menuitem', { name: 'Close topic' }))
    const dialog = await screen.findByRole('dialog', { name: 'Close topic' })
    expect(requestMock.doRequest).not.toHaveBeenCalled()

    await userEvent.click(within(dialog).getByRole('button', { name: 'Close topic' }))
    await waitFor(() =>
      expect(updateTopic).toHaveBeenCalledWith(
        expect.objectContaining({ topicId: 'topic-1', state: TopicState.CLOSED }),
      ),
    )
    expect(requestMock.doRequest).toHaveBeenCalledWith('/v2/topics/topic-1', {
      method: 'DELETE',
      requiresAuth: true,
      data: { notifyUser: true, reason: 'TOPIC_FILLED' },
    })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('resumes a paused topic without a dialog', async () => {
    requestMock.doRequest.mockResolvedValueOnce({ ok: true, status: 200, data: topic })
    renderList([{ ...topic, state: TopicState.PAUSED }])
    await openMenu()
    expect(screen.queryByRole('menuitem', { name: 'Pause applications' })).toBeNull()
    await userEvent.click(screen.getByRole('menuitem', { name: 'Resume applications' }))
    await waitFor(() =>
      expect(updateTopic).toHaveBeenCalledWith(expect.objectContaining({ state: TopicState.OPEN })),
    )
    expect(requestMock.doRequest).toHaveBeenCalledWith('/v2/topics/topic-1/resume', {
      method: 'PUT',
      requiresAuth: true,
      data: undefined,
    })
  })

  it('says that topics are loading and when there are none', () => {
    const { unmount } = renderList([], vi.fn(), { topics: undefined, isLoading: true })
    expect(screen.getByRole('status')).toHaveTextContent('Loading topics')
    unmount()

    // The server leaves out empty collections
    renderList(undefined)
    expect(screen.getByRole('heading', { name: 'No topics to show' })).toBeVisible()
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('pages through more topics than fit on one page', async () => {
    const { unmount } = renderList([topic], vi.fn(), { topics: pageOf([topic], 41) })
    await userEvent.click(screen.getByRole('button', { name: '3' }))
    expect(setPage).toHaveBeenCalledWith(2)
    unmount()

    renderList([topic])
    expect(screen.queryByRole('navigation')).toBeNull()
  })

  it('goes back when the last topic of the last page is gone', () => {
    renderList(undefined, vi.fn(), { topics: pageOf(undefined, 20), page: 1 })
    expect(setPage).toHaveBeenCalledWith(0)
  })
})
