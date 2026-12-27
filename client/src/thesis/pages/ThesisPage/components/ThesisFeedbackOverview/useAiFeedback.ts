import { GLOBAL_CONFIG } from '@/core/config/global'
import { useReviewProgress } from '@/core/hooks/useReviewProgress'
import { ApiError } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import {
  useLoadedThesisContext,
  useThesisUpdateAction,
} from '@/thesis/providers/ThesisProvider/hooks'
import type { IThesis } from '@/thesis/requests/responses/thesis'
import type { FeedbackType } from '@/thesis/utils/feedbackLabels'

/**
 * AI feedback that students request themselves. The review runs on the server, which saves each
 * finding as feedback with the source AI. The answer is the thesis with the new entries.
 */
export const useAiFeedback = (type: FeedbackType) => {
  const { thesis } = useLoadedThesisContext()
  const { steps, total, start, stop } = useReviewProgress()

  const [loading, request] = useThesisUpdateAction(async () => {
    const jobId = crypto.randomUUID()
    try {
      // Progress events are not replayed, so the subscription has to be live before the review
      // starts. Otherwise the first calls finish unseen.
      await start(jobId)

      const response = await doRequest<IThesis>('/v2/ai-review/auto', {
        method: 'POST',
        requiresAuth: true,
        data: { thesisId: thesis.thesisId, reviewType: type, jobId },
      })

      if (response.ok) {
        return response.data
      } else {
        throw new ApiError(response)
      }
    } finally {
      stop()
    }
  }, 'AI feedback generated')

  return {
    /** Without the feature, the server does not know the request. */
    isAvailable: GLOBAL_CONFIG.ai_enabled,
    loading,
    request,
    steps,
    total,
  }
}
