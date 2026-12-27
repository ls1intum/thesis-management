import { ProgressBar, ProgressSpinner } from '@tumaet/ui-react'
import { CheckCircleIcon, XCircleIcon } from '@phosphor-icons/react'
import type { IReviewProgressStep } from '@/core/hooks/useReviewProgress'
import classes from './AiReviewProgress.module.css'

interface IAiReviewProgressProps {
  steps: IReviewProgressStep[]
  total: number
}

/**
 * Live checklist of the individual calls an AI review makes (one per category, plus a merge call),
 * shown while the review is running. Without live progress, only the text is there.
 */
const AiReviewProgress = ({ steps, total }: IAiReviewProgressProps) => {
  const doneCount = steps.filter((step) => step.status !== 'STARTED').length
  const hasFailure = steps.some((step) => step.status === 'FAILED')

  return (
    <div className={classes.progress}>
      <p role='status'>The AI is reading the document. This takes a few minutes.</p>
      {steps.length > 0 && (
        <>
          <ProgressBar
            size='small'
            aria-label='AI review'
            severity={hasFailure ? 'danger' : 'primary'}
            value={total > 0 ? (doneCount / total) * 100 : 0}
          />
          <p>
            {doneCount} of {total || steps.length} checks finished
          </p>
          <ul>
            {steps.map((step) => (
              <li key={step.stepId} data-status={step.status}>
                {step.status === 'STARTED' && (
                  <ProgressSpinner aria-hidden className={classes.spinner} />
                )}
                {step.status === 'COMPLETED' && (
                  <CheckCircleIcon role='img' aria-label='Finished:' />
                )}
                {step.status === 'FAILED' && <XCircleIcon role='img' aria-label='Failed:' />}
                {step.label}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

export default AiReviewProgress
