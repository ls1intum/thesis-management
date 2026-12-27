import { use, useState } from 'react'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { TopicsContext } from '@/core/topic/providers/TopicsProvider/context'
import type { ITopic, ITopicOverview } from '@/core/topic/requests/responses/topic'
import { toTopicOverview } from '@/core/topic/requests/responses/topic'
import { showSimpleError, showSimpleSuccess } from '@/core/utils/notification'

/**
 * Pauses and resumes the applications for a topic and reports the result to the user. The surrounding
 * topic list, if there is one, is updated. Both functions return whether the request succeeded.
 */
export const useTopicApplications = (
  topic: ITopicOverview,
  onChange?: (topic: ITopic) => unknown,
) => {
  // Optional so this also works outside the Manage topics list, e.g. on the topic page
  const topicsContext = use(TopicsContext)
  const [loading, setLoading] = useState(false)

  const submit = async (action: 'pause' | 'resume', data?: { resumeAt: string | null }) => {
    setLoading(true)

    try {
      const response = await doRequest<ITopic>(`/v2/topics/${topic.topicId}/${action}`, {
        method: 'PUT',
        requiresAuth: true,
        data,
      })

      if (!response.ok) {
        showSimpleError(getApiResponseErrorMessage(response))
        return false
      }

      topicsContext?.updateTopic(toTopicOverview(response.data))
      onChange?.(response.data)
      showSimpleSuccess(action === 'pause' ? 'Applications paused' : 'Applications resumed')
      return true
    } finally {
      setLoading(false)
    }
  }

  return {
    loading,
    pause: (resumeAt: string | null) => submit('pause', { resumeAt }),
    resume: () => submit('resume'),
  }
}
