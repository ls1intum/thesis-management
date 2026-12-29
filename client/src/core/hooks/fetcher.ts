import type { IThesis } from '@/thesis/requests/responses/thesis'
import { useEffect, useState } from 'react'
import { doRequest } from '@/core/requests/request'
import { showSimpleError } from '@/core/utils/notification'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import type { ITopic, ITopicOverview, TopicState } from '@/core/topic/requests/responses/topic'
import type { PaginationResponse } from '@/core/requests/responses/pagination'
import type { ILightResearchGroup } from '@/core/group/requests/responses/researchGroup'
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

/** A document the server may have already: not loaded yet, not available at the moment, or none at all. */
export type StoredFile = File | 'loading' | 'failed' | undefined

/** Loads a stored PDF once, so a form can show it and send it again. Without address there is no file. */
export function useStoredPdf(
  url: string | undefined,
  filename: string,
  onLoad: (file: StoredFile) => unknown,
) {
  // Saving the form changes what the server has, but the form knows that file already
  const [initialUrl] = useState(url)

  useEffect(() => {
    if (initialUrl) {
      return doRequest<Blob>(
        initialUrl,
        { method: 'GET', requiresAuth: true, responseType: 'blob' },
        (response) => {
          if (response.ok) {
            onLoad(new File([response.data], filename, { type: 'application/pdf' }))
          } else {
            showSimpleError(getApiResponseErrorMessage(response))
            onLoad(response.status === 404 ? undefined : 'failed')
          }
        },
      )
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the file is loaded once
  }, [initialUrl])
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

/** All research groups, for people who are not logged in as well. `undefined` while they are loading. */
export function useResearchGroups() {
  const [researchGroups, setResearchGroups] = useState<ILightResearchGroup[]>()

  useEffect(
    () =>
      doRequest<ILightResearchGroup[]>(
        '/v2/research-groups/light',
        { method: 'GET', requiresAuth: false, params: { search: '' } },
        (response) => {
          if (!response.ok) {
            showSimpleError(getApiResponseErrorMessage(response))
          }

          setResearchGroups(response.ok ? response.data : [])
        },
      ),
    [],
  )

  return researchGroups
}
