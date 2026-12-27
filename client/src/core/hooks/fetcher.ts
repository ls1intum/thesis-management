import type { IThesis } from '@/thesis/requests/responses/thesis'
import { useEffect, useState } from 'react'
import { doRequest } from '@/core/requests/request'
import { showSimpleError } from '@/core/utils/notification'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import type { ITopic, ITopicOverview, TopicState } from '@/core/topic/requests/responses/topic'
import type { PaginationResponse } from '@/core/requests/responses/pagination'
import type { IApplicationLimit } from '@/core/application/requests/responses/applicationLimit'

export function useThesis(thesisId: string | undefined) {
  const [thesis, setThesis] = useState<IThesis | false>()

  useEffect(() => {
    setThesis(thesisId ? undefined : false)

    if (thesisId) {
      return doRequest<IThesis>(
        `/v2/theses/${thesisId}`,
        {
          method: 'GET',
          requiresAuth: true,
        },
        (res) => {
          if (!res.ok) {
            showSimpleError(getApiResponseErrorMessage(res))
          }

          setThesis(res.ok ? res.data : false)
        },
      )
    }
  }, [thesisId])

  return thesis
}

export function useTopic(topicId: string | undefined) {
  const [topic, setTopic] = useState<ITopic | false>()

  useEffect(() => {
    setTopic(topicId ? undefined : false)

    if (topicId) {
      return doRequest<ITopic>(
        `/v2/topics/${topicId}`,
        {
          method: 'GET',
          requiresAuth: false,
        },
        (res) => {
          if (!res.ok) {
            showSimpleError(getApiResponseErrorMessage(res))
          }

          setTopic(res.ok ? res.data : false)
        },
      )
    }
  }, [topicId])

  return topic
}

/**
 * Loads a stored PDF. Returns whether it is still loading or could not be loaded, so that a form
 * does not take it for removed.
 */
export function useApiPdfFile(
  url: string | undefined,
  filename: string,
  onLoad: (data: File | undefined) => unknown,
): 'loading' | 'failed' | undefined {
  const [answer, setAnswer] = useState<{ url: string; failed: boolean }>()

  useEffect(() => {
    onLoad(undefined)

    if (url) {
      return doRequest<Blob>(
        url,
        {
          method: 'GET',
          requiresAuth: true,
          responseType: 'blob',
        },
        (response) => {
          if (response.ok) {
            onLoad(new File([response.data], filename, { type: 'application/pdf' }))
          } else {
            showSimpleError(getApiResponseErrorMessage(response))
          }
          // Without the file on the server (404), there is nothing that could get lost
          setAnswer({ url, failed: !response.ok && response.status !== 404 })
        },
      )
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- onLoad is recreated by callers each render; refetching on its identity would loop
  }, [url, filename])

  if (!url) {
    return undefined
  }
  if (answer?.url !== url) {
    return 'loading'
  }
  return answer.failed ? 'failed' : undefined
}

// Without states, the server returns the open topics.
export function useAllTopics(states?: TopicState[]) {
  const [topics, setTopics] = useState<ITopicOverview[]>()
  const statesKey = states?.join(',') ?? ''

  useEffect(() => {
    setTopics(undefined)

    return doRequest<PaginationResponse<ITopicOverview>>(
      `/v2/topics`,
      {
        method: 'GET',
        requiresAuth: true,
        params: {
          limit: 1000,
          includeClosed: 'false',
          states: statesKey,
        },
      },
      (res) => {
        if (!res.ok) {
          showSimpleError(getApiResponseErrorMessage(res))
        }

        // The server omits empty lists from its JSON, so a research group without open topics
        // returns no `content`. Fall back to [] so callers can tell "no topics" from "loading".
        setTopics(res.ok ? (res.data.content ?? []) : [])
      },
    )
  }, [statesKey])

  return topics
}

export function useApplicationLimit(researchGroupId: string | undefined) {
  const [limit, setLimit] = useState<IApplicationLimit>()

  useEffect(() => {
    setLimit(undefined)

    if (researchGroupId) {
      // The limit is only a hint for students (the server enforces it), so a failed request shows nothing.
      return doRequest<IApplicationLimit>(
        `/v2/research-groups/${researchGroupId}/application-limit`,
        {
          method: 'GET',
          requiresAuth: false,
        },
        (res) => {
          if (res.ok) {
            setLimit(res.data ?? {})
          }
        },
      )
    }
  }, [researchGroupId])

  return limit
}
