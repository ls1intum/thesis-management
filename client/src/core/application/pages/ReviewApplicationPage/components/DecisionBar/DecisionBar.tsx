import type { RefObject } from 'react'
import { useRef, useState } from 'react'
import { Button } from '@tumaet/ui-react'
import { AcceptApplicationDialog } from '@/core/application/components/AcceptApplicationDialog/AcceptApplicationDialog'
import { RejectApplicationDialog } from '@/core/application/components/RejectApplicationDialog/RejectApplicationDialog'
import { moveApplicationCount } from '@/core/application/components/StudentApplicationCountBadge/studentApplicationCounts'
import {
  NOT_REVIEWED,
  REVIEW_REASONS,
} from '@/core/application/pages/ReviewApplicationPage/reviewReasons'
import { useApplicationsContextUpdater } from '@/core/application/providers/ApplicationsProvider/hooks'
import type { IApplication } from '@/core/application/requests/responses/application'
import { ApplicationState } from '@/core/application/requests/responses/application'
import { useLoggedInUser } from '@/core/hooks/authentication'
import { useIsSmallerBreakpoint } from '@/core/hooks/theme'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { SelectField } from '@/core/ui/SelectField'
import { showSimpleError, showSimpleSuccess } from '@/core/utils/notification'
import type { IInterviewProcess } from '@/interview/requests/responses/interview'
import classes from './DecisionBar.module.css'

interface IDecisionBarProps {
  application: IApplication
  onChange: (application: IApplication) => unknown
  /** Gets the focus after a decision, because the buttons are gone then. */
  afterDecision: RefObject<HTMLElement | null>
}

/** What can be done with an application that is not decided yet. */
export const DecisionBar = ({ application, onChange, afterDecision }: IDecisionBarProps) => {
  const { applicationId, topic, state } = application

  const user = useLoggedInUser()
  const isSmallScreen = useIsSmallerBreakpoint('md')
  const updateApplicationContext = useApplicationsContextUpdater()

  const [dialog, setDialog] = useState<'accept' | 'reject'>()
  const [saving, setSaving] = useState<'review' | 'interview'>()
  const finalFocus = useRef<HTMLElement>(null)

  const isNew = state === ApplicationState.NOT_ASSESSED
  const isUndecided = isNew || state === ApplicationState.INTERVIEWING
  const size = isSmallScreen ? 'small' : 'default'

  const update = (next: IApplication) => {
    updateApplicationContext(next)
    onChange(next)
  }

  const openDialog = (next: 'accept' | 'reject', button: HTMLElement) => {
    finalFocus.current = button
    setDialog(next)
  }

  const onDecision = (next: IApplication) => {
    finalFocus.current = afterDecision.current
    onChange(next)
  }

  const review = async (reason: string) => {
    setSaving('review')

    try {
      const response = await doRequest<IApplication>(`/v2/applications/${applicationId}/review`, {
        method: 'PUT',
        requiresAuth: true,
        data: { reason },
      })

      if (response.ok) {
        showSimpleSuccess('Your review is saved')
        update(response.data)
      } else {
        showSimpleError(getApiResponseErrorMessage(response))
      }
    } finally {
      setSaving(undefined)
    }
  }

  const addToInterviews = async (topicId: string) => {
    setSaving('interview')

    try {
      const response = await doRequest<IInterviewProcess>('/v2/interview-process', {
        method: 'POST',
        requiresAuth: true,
        data: { topicId, intervieweeApplicationIds: [applicationId] },
      })

      if (response.ok) {
        showSimpleSuccess('The student is added to the interviews of the topic')
        update({
          ...application,
          state: ApplicationState.INTERVIEWING,
          studentApplicationCounts: moveApplicationCount(
            application.studentApplicationCounts,
            state,
            ApplicationState.INTERVIEWING,
          ),
        })
      } else {
        showSimpleError(getApiResponseErrorMessage(response))
      }
    } finally {
      setSaving(undefined)
    }
  }

  const ownReview = application.reviewers?.find((x) => x.user.userId === user.userId)

  return (
    <>
      {isUndecided && (
        <div className={classes.bar} role='group' aria-label='Decision'>
          <Button size={size} onClick={(event) => openDialog('accept', event.currentTarget)}>
            Accept…
          </Button>
          {isNew && (
            <Button
              size={size}
              variant='outlined'
              disabled={!topic}
              loading={saving === 'interview'}
              onClick={() => topic && void addToInterviews(topic.topicId)}
            >
              Add to interviews
            </Button>
          )}
          <Button
            size={size}
            variant='text'
            severity='danger'
            onClick={(event) => openDialog('reject', event.currentTarget)}
          >
            Reject…
          </Button>
          {isNew && (
            <div className={classes.review}>
              <SelectField
                label='Your review'
                options={REVIEW_REASONS}
                value={ownReview?.reason ?? NOT_REVIEWED}
                disabled={saving === 'review'}
                onChange={(reason) => void review(reason)}
              />
            </div>
          )}
          {isNew && !topic && (
            <p className={classes.note}>
              Interviews belong to a topic, so they are not available for suggested topics.
            </p>
          )}
        </div>
      )}
      <AcceptApplicationDialog
        application={application}
        opened={dialog === 'accept'}
        onClose={() => setDialog(undefined)}
        onAccepted={onDecision}
        finalFocus={finalFocus}
      />
      <RejectApplicationDialog
        application={application}
        opened={dialog === 'reject'}
        onClose={() => setDialog(undefined)}
        onRejected={onDecision}
        finalFocus={finalFocus}
      />
    </>
  )
}
