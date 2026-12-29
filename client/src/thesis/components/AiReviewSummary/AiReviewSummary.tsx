import type { ReactNode } from 'react'
import { Tag } from '@tumaet/ui-react'
import { ResolvedFeedbackList } from '@/thesis/components/FeedbackIteration/FeedbackIteration'
import type { AIAssessment } from '@/thesis/utils/feedbackLabels'
import { ASSESSMENT_LABEL, ASSESSMENT_TAG } from '@/thesis/utils/feedbackLabels'
import classes from './AiReviewSummary.module.css'

interface IAiReviewSummaryProps {
  review: {
    score?: number | null
    assessment?: AIAssessment | null
    summary?: string | null
    resolvedFeedbackIds?: string[] | null
  }
  /** Existing feedback on the same document, to name the entries that are resolved. */
  feedback: Array<{ feedbackId: string; feedback?: string }>
  /** Shown below, such as where the review comes from. */
  children: ReactNode
}

/** Result of an AI review: score, summary and what is resolved since the last one. */
const AiReviewSummary = ({ review, feedback, children }: IAiReviewSummaryProps) => {
  const { score, assessment, summary, resolvedFeedbackIds } = review

  return (
    <div className={classes.review}>
      <div className={classes.header}>
        <h3>{typeof score === 'number' ? `Overall score: ${score}/100` : 'AI review'}</h3>
        {assessment && (
          <Tag size='sm' severity={ASSESSMENT_TAG[assessment]}>
            {ASSESSMENT_LABEL[assessment]}
          </Tag>
        )}
      </div>
      {summary && <p className={classes.summary}>{summary}</p>}
      <ResolvedFeedbackList resolvedFeedbackIds={resolvedFeedbackIds} feedback={feedback} />
      {children}
    </div>
  )
}

export default AiReviewSummary
