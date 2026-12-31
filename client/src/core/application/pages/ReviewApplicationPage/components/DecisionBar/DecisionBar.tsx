import type { RefObject } from 'react'
import { useEffect, useRef, useState } from 'react'
import { Button, buttonAttributes } from '@tumaet/ui-react'
import { Link } from 'react-router'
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
import { hasInterviews } from '@/core/hooks/group-features'
import { useIsSmallerBreakpoint } from '@/core/hooks/theme'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { SelectField } from '@/core/ui/SelectField'
import { showSimpleError, showSimpleSuccess } from '@/core/utils/notification'
import type { IInterviewProcess } from '@/interview/requests/responses/interview'
import classes from './DecisionBar.module.css'
import { useInterviewsPath } from './useInterviewsPath'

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

  // These belong to one application: the next one takes its place without a new component
  const [dialog, setDialog] = useState<{ action: 'accept' | 'reject'; applicationId: string }>()
  const [saving, setSaving] = useState<{ action: 'review' | 'interview'; applicationId: string }>()
  const openedDialog = dialog?.applicationId === applicationId ? dialog.action : undefined
  const savingAction = saving?.applicationId === applicationId ? saving.action : undefined
  const finalFocus = useRef<HTMLElement>(null)

  const latestApplication = useRef(application)
  useEffect(() => {
    latestApplication.current = application
  }, [application])

  const isNew = state === ApplicationState.NOT_ASSESSED
  const usesInterviews = hasInterviews(application.researchGroup)
  const isUndecided = isNew || state === ApplicationState.INTERVIEWING
  const size = isSmallScreen ? 'small' : 'default'

  const [added, setAdded] = useState<{ applicationId: string; interviewProcessId: string }>()
  const interviewsPath = useInterviewsPath(
    application,
    added?.applicationId === applicationId ? added.interviewProcessId : undefined,
  )
  const interviewsLink = useRef<HTMLAnchorElement>(null)
  /** Application whose link takes the place of the button that had the focus. */
  const addedId = useRef<string>(undefined)
  useEffect(() => {
    if (state === ApplicationState.INTERVIEWING && addedId.current === applicationId) {
      addedId.current = undefined
      interviewsLink.current?.focus({ preventScroll: true })
    }
  }, [applicationId, state])

  const update = (next: IApplication) => {
    updateApplicationContext(next)
    onChange(next)
  }

  const openDialog = (action: 'accept' | 'reject', button: HTMLElement) => {
    finalFocus.current = button
    setDialog({ action, applicationId })
  }

  const onSaved = () =>
    setSaving((current) => (current?.applicationId === applicationId ? undefined : current))

  const onDecision = (next: IApplication) => {
    finalFocus.current = afterDecision.current
    onChange(next)
  }

  const review = async (reason: string) => {
    setSaving({ action: 'review', applicationId })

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
      onSaved()
    }
  }

  const addToInterviews = async (topicId: string, button: HTMLElement) => {
    setSaving({ action: 'interview', applicationId })

    try {
      const response = await doRequest<IInterviewProcess>('/v2/interview-process', {
        method: 'POST',
        requiresAuth: true,
        data: { topicId, intervieweeApplicationIds: [applicationId] },
      })

      if (response.ok) {
        showSimpleSuccess('The student is added to the interviews of the topic')
        setAdded({ applicationId, interviewProcessId: response.data.interviewProcessId })
        // The comment may have been saved in the meantime
        const { current } = latestApplication
        // Only if nobody has gone on to something else in the meantime
        if (document.activeElement === document.body || document.activeElement === button) {
          addedId.current = applicationId
        }
        update({
          ...(current.applicationId === applicationId ? current : application),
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
      onSaved()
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
          {isNew && usesInterviews && (
            <Button
              size={size}
              variant='outlined'
              className={classes.interviews}
              disabled={!topic}
              loading={savingAction === 'interview'}
              onClick={(event) => topic && void addToInterviews(topic.topicId, event.currentTarget)}
            >
              Add to interviews
            </Button>
          )}
          {!isNew && (
            <div className={classes.interviewsLink}>
              <Link
                ref={interviewsLink}
                to={interviewsPath}
                {...buttonAttributes({ size, variant: 'outlined' })}
              >
                Open interviews
              </Link>
            </div>
          )}
          <Button
            size={size}
            variant='text'
            severity='danger'
            onClick={(event) => openDialog('reject', event.currentTarget)}
          >
            Reject…
          </Button>
          {isNew && usesInterviews && !topic && (
            <p className={classes.note}>Interviews are not available for suggested topics.</p>
          )}
          <div className={classes.review}>
            <SelectField
              label='Your review'
              options={REVIEW_REASONS}
              value={ownReview?.reason ?? NOT_REVIEWED}
              // During the interviews it can only be read, but stays so that the bar keeps its shape
              disabled={!isNew || savingAction === 'review'}
              onChange={(reason) => void review(reason)}
            />
          </div>
        </div>
      )}
      <AcceptApplicationDialog
        application={application}
        opened={openedDialog === 'accept'}
        onClose={() => setDialog(undefined)}
        onAccepted={onDecision}
        finalFocus={finalFocus}
      />
      <RejectApplicationDialog
        application={application}
        opened={openedDialog === 'reject'}
        onClose={() => setDialog(undefined)}
        onRejected={onDecision}
        finalFocus={finalFocus}
      />
    </>
  )
}
