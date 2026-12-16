import { beforeEach, describe, expect, test, vi } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { useAllTopics, useApplicationLimit } from '@/core/hooks/fetcher'
import { TopicState } from '@/core/topic/requests/responses/topic'

const doRequest = vi.hoisted(() => vi.fn())
const showSimpleError = vi.hoisted(() => vi.fn())

vi.mock('@/core/requests/request', () => ({ doRequest }))
vi.mock('@/core/utils/notification', () => ({ showSimpleError }))

// Calls the doRequest callback with the given response, the way the real helper does.
const respondWith = (response: unknown) => {
  doRequest.mockImplementation(
    (_url: string, _options: unknown, callback: (res: unknown) => void) => {
      callback(response)
      return () => {}
    },
  )
}

describe('useAllTopics', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  test('returns the topics of the response', async () => {
    respondWith({
      ok: true,
      status: 200,
      data: {
        content: [{ topicId: 't1' }],
        pageNumber: 0,
        pageSize: 1000,
        totalElements: 1,
        totalPages: 1,
        last: true,
      },
    })

    const { result } = renderHook(() => useAllTopics())

    await waitFor(() => expect(result.current).toEqual([{ topicId: 't1' }]))
  })

  // The server omits empty lists from its JSON. Without a fallback the hook stayed `undefined`,
  // which callers read as "still loading", so the applications page never loaded (#1470).
  test('returns an empty list when the response has no content', async () => {
    respondWith({
      ok: true,
      status: 200,
      data: { pageNumber: 0, pageSize: 500, totalElements: 0, totalPages: 0, last: true },
    })

    const { result } = renderHook(() => useAllTopics())

    await waitFor(() => expect(result.current).toEqual([]))
  })

  test('asks for the given topic states', async () => {
    // Staff also need paused topics to filter the applications they still review.
    respondWith({
      ok: true,
      status: 200,
      data: {
        content: [],
        pageNumber: 0,
        pageSize: 1000,
        totalElements: 0,
        totalPages: 0,
        last: true,
      },
    })

    renderHook(() => useAllTopics([TopicState.OPEN, TopicState.PAUSED]))

    await waitFor(() =>
      expect(doRequest).toHaveBeenCalledWith(
        '/v2/topics',
        expect.objectContaining({ params: expect.objectContaining({ states: 'OPEN,PAUSED' }) }),
        expect.any(Function),
      ),
    )
  })

  test('returns an empty list and shows an error when the request fails', async () => {
    respondWith({ ok: false, status: 500, data: { message: 'boom' } })

    const { result } = renderHook(() => useAllTopics())

    await waitFor(() => expect(result.current).toEqual([]))
    expect(showSimpleError).toHaveBeenCalled()
  })
})

describe('useApplicationLimit', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  test('loads the limit of the research group', async () => {
    respondWith({ ok: true, status: 200, data: { maxOpenApplications: 3, openApplications: 1 } })

    const { result } = renderHook(() => useApplicationLimit('group-1'))

    await waitFor(() =>
      expect(result.current).toEqual({ maxOpenApplications: 3, openApplications: 1 }),
    )
    expect(doRequest).toHaveBeenCalledWith(
      '/v2/research-groups/group-1/application-limit',
      { method: 'GET', requiresAuth: false },
      expect.any(Function),
    )
  })

  test('sends no request without a research group', () => {
    const { result } = renderHook(() => useApplicationLimit(''))

    expect(result.current).toBeUndefined()
    expect(doRequest).not.toHaveBeenCalled()
  })

  // The limit is only a hint for students; the server enforces it.
  test('shows no error when the request fails', () => {
    respondWith({ ok: false, status: 500, data: undefined })

    const { result } = renderHook(() => useApplicationLimit('group-1'))

    expect(result.current).toBeUndefined()
    expect(showSimpleError).not.toHaveBeenCalled()
  })
})
