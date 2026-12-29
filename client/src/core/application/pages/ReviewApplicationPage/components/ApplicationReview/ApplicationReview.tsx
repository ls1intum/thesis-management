import type { RefObject } from 'react'
import { useEffect, useRef } from 'react'
import { CaretLeftIcon, CaretRightIcon } from '@phosphor-icons/react'
import { Tag } from '@tumaet/ui-react'
import ApplicationDeleteButton from '@/core/application/components/ApplicationDeleteButton/ApplicationDeleteButton'
import { ApplicantHeader } from '@/core/application/components/ApplicationData/ApplicantHeader'
import ApplicationData from '@/core/application/components/ApplicationData/ApplicationData'
import { ReviewComment } from '@/core/application/components/ReviewComment/ReviewComment'
import { DecisionBar } from '@/core/application/pages/ReviewApplicationPage/components/DecisionBar/DecisionBar'
import {
  NOT_REVIEWED,
  REVIEW_REASONS,
} from '@/core/application/pages/ReviewApplicationPage/reviewReasons'
import type { useApplicationNavigation } from '@/core/application/pages/ReviewApplicationPage/useApplicationNavigation'
import type { IApplication } from '@/core/application/requests/responses/application'
import { IconButton } from '@/core/ui/IconButton'
import { Person } from '@/core/ui/Person'
import { formatDateTime } from '@/core/utils/format'
import classes from './ApplicationReview.module.css'

interface IApplicationReviewProps {
  application: IApplication
  navigation: ReturnType<typeof useApplicationNavigation>
  onChange: (application: IApplication) => unknown
  onDelete: () => void
  /** Gets the focus after the deletion. */
  afterDeletion: RefObject<HTMLElement | null>
  /** Moves the focus to the name when the application opens, because it takes the place of the list. */
  focusName: boolean
}

/** One application with everything that is needed to decide about it. */
const ApplicationReview = (props: IApplicationReviewProps) => {
  const { application, navigation, onChange, onDelete, afterDeletion, focusName } = props
  const { applicationId } = application
  const { position, total, hasPrevious, hasNext, goToPrevious, goToNext } = navigation

  const name = useRef<HTMLHeadingElement>(null)
  const focusFromStart = useRef(focusName)

  useEffect(() => {
    if (focusFromStart.current) {
      name.current?.focus({ preventScroll: true })
    }
  }, [])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [applicationId])

  return (
    // The buttons for the neighbours stay in place, so that they keep the focus from application to application
    <div className={classes.review}>
      <div className={classes.block}>
        <ApplicantHeader
          application={application}
          nameRef={name}
          actions={
            <>
              <ApplicationDeleteButton
                application={application}
                onDelete={onDelete}
                afterDeletion={afterDeletion}
              />
              {position && (
                <span className={classes.position}>
                  {position} of {total}
                </span>
              )}
              <IconButton
                label='Previous application'
                icon={<CaretLeftIcon />}
                aria-disabled={!hasPrevious}
                className={classes.neighbour}
                onClick={goToPrevious}
              />
              <IconButton
                label='Next application'
                icon={<CaretRightIcon />}
                aria-disabled={!hasNext}
                className={classes.neighbour}
                onClick={goToNext}
              />
            </>
          }
        />
      </div>
      <ApplicationData key={applicationId} application={application} />
      <div className={`${classes.block} ${classes.comment}`}>
        <Reviews application={application} />
        <ReviewComment key={applicationId} application={application} onChange={onChange} />
      </div>
      <DecisionBar application={application} onChange={onChange} afterDecision={name} />
    </div>
  )
}

/** What staff said about the application so far. */
const Reviews = ({ application }: { application: IApplication }) => {
  const reviews = (application.reviewers ?? []).filter(({ reason }) => reason !== NOT_REVIEWED)

  return (
    reviews.length > 0 && (
      <section>
        <h3>Reviews</h3>
        <ul className={classes.reviews}>
          {reviews.map(({ user, reason, reviewedAt }) => (
            <li key={user.userId}>
              <Person user={user} />
              <Tag size='sm' severity={reason === 'INTERESTED' ? 'success' : 'secondary'}>
                {REVIEW_REASONS.find(({ value }) => value === reason)?.label ?? reason}
              </Tag>
              <span className={classes.date}>{formatDateTime(reviewedAt)}</span>
            </li>
          ))}
        </ul>
      </section>
    )
  )
}

export default ApplicationReview
