import { useRef, useState } from 'react'
import { useReviewProgress } from '@/core/hooks/useReviewProgress'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { showSimpleError } from '@/core/utils/notification'
import type {
  IFeedbackEntry,
  IServerDraft,
} from '@/thesis/pages/ThesisPage/components/ThesisFeedbackRequestButton/feedbackEntry'
import { entriesFromDrafts } from '@/thesis/pages/ThesisPage/components/ThesisFeedbackRequestButton/feedbackEntry'
import { ThesisFeedbackSource } from '@/thesis/requests/responses/thesis'
import type { AIAssessment, FeedbackType } from '@/thesis/utils/feedbackLabels'

export interface IAiReview {
  assessment?: AIAssessment
  score?: number | null
  summary?: string
  drafts?: IServerDraft[]
  resolvedFeedbackIds?: string[]
  documentVersionId?: string
}

/** Lets the AI review the latest document and drafts an entry for each of its findings. */
export const useAiDrafts = (
  thesisId: string,
  type: FeedbackType,
  onDrafts: (entries: IFeedbackEntry[]) => void,
) => {
  const { steps, total, start, stop } = useReviewProgress()

  const [generating, setGenerating] = useState(false)
  const [review, setReview] = useState<IAiReview>()
  // Identifies the review whose answer is still wanted. An answer that arrives after the
  // instructor discarded everything can be recognised as stale.
  const token = useRef(0)

  const generate = async () => {
    const current = ++token.current
    const jobId = crypto.randomUUID()

    setGenerating(true)
    try {
      // Progress events are not replayed, so the subscription has to be live before the review
      // starts. Otherwise the first calls finish unseen.
      await start(jobId)

      const response = await doRequest<IAiReview>('/v2/ai-review/preview', {
        method: 'POST',
        requiresAuth: true,
        data: { thesisId, reviewType: type, jobId },
      })

      if (token.current !== current) {
        return
      }

      if (response.ok) {
        // Rows the AI drafted and the instructor reviews before saving are saved as AI + Instructor
        onDrafts(
          entriesFromDrafts(
            response.data.drafts ?? [],
            ThesisFeedbackSource.AI_REVIEWED_BY_HUMAN,
            response.data.documentVersionId,
          ),
        )
        setReview(response.data)
      } else {
        showSimpleError(getApiResponseErrorMessage(response))
      }
    } finally {
      if (token.current === current) {
        setGenerating(false)
        stop()
      }
    }
  }

  return {
    generating,
    steps,
    total,
    review,
    generate,
    /** Forgets the result. A review that is still running adds its drafts later. */
    clearReview: () => setReview(undefined),
    /** Forgets the result and ignores the review that is still running. */
    cancel: () => {
      token.current += 1
      setGenerating(false)
      setReview(undefined)
      stop()
    },
  }
}

export type AiDrafts = ReturnType<typeof useAiDrafts>
