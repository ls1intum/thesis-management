import { useState } from 'react'
import { PaperPlaneTiltIcon, XIcon } from '@phosphor-icons/react'
import { Button, Tag } from '@tumaet/ui-react'
import { Link } from 'react-router'
import { ApplicationStateTag } from '@/core/application/components/ApplicationStateTag/ApplicationStateTag'
import { ApplicationState } from '@/core/application/requests/responses/application'
import { CustomAvatar } from '@/core/components/CustomAvatar/CustomAvatar'
import { CheckboxField } from '@/core/ui/CheckboxField'
import { createScoreLabel, formatUser } from '@/core/utils/format'
import InterviewSlotInformation from '@/interview/components/InterviewSlotInformation/InterviewSlotInformation'
import type { IIntervieweeLightWithNextSlot } from '@/interview/requests/responses/interview'
import { InterviewState } from '@/interview/requests/responses/interview'
import AcceptApplicantModal from './AcceptApplicantModal'
import CancelSlotConfirmationModal from './CancelSlotConfirmationModal'
import classes from './IntervieweesList.module.css'
import { getInterviewState, isAssessed, SCORE_SEVERITY, STATE_SEVERITY } from './intervieweeState'

interface IIntervieweeCardProps {
  interviewee: IIntervieweeLightWithNextSlot
  /** Address of the page with the notes and the score. */
  to: string
  /** People are chosen for invitations: a checkbox takes the place of the link. */
  selection?: { selected: boolean; onChange: (selected: boolean) => void }
  onInvite: () => void
  /** An invitation is being sent. */
  isSending: boolean
  onAcceptedOrRejected: () => void
}

/** One interviewee with the state of the interview and what can be done next. */
const IntervieweeCard = (props: IIntervieweeCardProps) => {
  const { interviewee, to, selection, onInvite, isSending, onAcceptedOrRejected } = props
  const { user, nextSlot, applicationState } = interviewee

  const [cancelling, setCancelling] = useState(false)

  const name = formatUser(user) || 'Unknown person'
  const state = getInterviewState(interviewee)
  const score = interviewee.score ?? -1
  const isDecided =
    applicationState === ApplicationState.ACCEPTED || applicationState === ApplicationState.REJECTED

  const canInvite =
    !isDecided && (state === InterviewState.UNCONTACTED || state === InterviewState.INVITED)
  const canCancel = nextSlot && new Date(nextSlot.startDate) > new Date()

  return (
    <li className={classes.interviewee} aria-label={name}>
      <div className={classes.who}>
        <CustomAvatar user={user} />
        <div className={classes.facts}>
          {selection ? (
            <CheckboxField
              label={name}
              hint={isAssessed(interviewee) ? 'The interview has taken place already.' : undefined}
              checked={selection.selected}
              onChange={selection.onChange}
              disabled={isAssessed(interviewee)}
            />
          ) : (
            <h3 className={classes.name}>
              <Link to={to}>{name}</Link>
            </h3>
          )}
          <div className={classes.tags}>
            <Tag size='sm' severity={STATE_SEVERITY[state]}>
              {state}
            </Tag>
            {score >= 0 && (
              <Tag size='sm' severity={SCORE_SEVERITY[score]}>
                {createScoreLabel(score)}
              </Tag>
            )}
            {isDecided && <ApplicationStateTag state={applicationState} />}
          </div>
        </div>
      </div>
      <div className={classes.slot}>{nextSlot && <InterviewSlotInformation slot={nextSlot} />}</div>
      <div className={classes.actions}>
        {canInvite && (
          <Button
            size='small'
            variant='outlined'
            severity='secondary'
            icon={<PaperPlaneTiltIcon />}
            aria-label={`${state === InterviewState.UNCONTACTED ? 'Invite' : 'Invite again:'} ${name}`}
            disabled={isSending}
            onClick={onInvite}
          >
            {state === InterviewState.UNCONTACTED ? 'Invite' : 'Invite again'}
          </Button>
        )}
        {canCancel && (
          <Button
            size='small'
            variant='outlined'
            severity='secondary'
            icon={<XIcon />}
            aria-label={`Cancel interview with ${name}`}
            onClick={() => setCancelling(true)}
          >
            Cancel interview
          </Button>
        )}
        {state === InterviewState.COMPLETED && !isDecided && (
          <AcceptApplicantModal
            interviewee={interviewee}
            onAcceptSuccessfull={onAcceptedOrRejected}
          />
        )}
      </div>
      <CancelSlotConfirmationModal
        cancelModalOpen={cancelling}
        setCancelModalOpen={setCancelling}
        slot={nextSlot ?? undefined}
      />
    </li>
  )
}

export default IntervieweeCard
