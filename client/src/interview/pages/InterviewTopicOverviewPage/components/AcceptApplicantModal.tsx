import { useRef, useState } from 'react'
import { CheckIcon, XIcon } from '@phosphor-icons/react'
import { Button } from '@tumaet/ui-react'
import { AcceptApplicationDialog } from '@/core/application/components/AcceptApplicationDialog/AcceptApplicationDialog'
import { RejectApplicationDialog } from '@/core/application/components/RejectApplicationDialog/RejectApplicationDialog'
import { useApplicationsContext } from '@/core/application/providers/ApplicationsProvider/hooks'
import type { IApplication } from '@/core/application/requests/responses/application'
import { Row } from '@/core/ui/Row'
import type { IIntervieweeLightWithNextSlot } from '@/interview/requests/responses/interview'

interface AcceptApplicantModalProps {
  interviewee: IIntervieweeLightWithNextSlot
  /** Called after the application is accepted or rejected. */
  onAcceptSuccessfull?: () => void
}

/** Decision about somebody who was interviewed. */
const AcceptApplicantModal = ({ interviewee, onAcceptSuccessfull }: AcceptApplicantModalProps) => {
  const { fetchApplication } = useApplicationsContext()

  const [application, setApplication] = useState<IApplication>()
  const [loading, setLoading] = useState<'accept' | 'reject'>()
  const [dialog, setDialog] = useState<'accept' | 'reject'>()

  // A button loses the focus while it is loading
  const finalFocus = useRef<HTMLElement>(null)

  const openDialog = async (next: 'accept' | 'reject', button: HTMLElement) => {
    finalFocus.current = button
    setLoading(next)
    const loaded = await fetchApplication(interviewee.applicationId)
    setLoading(undefined)

    // Otherwise a message says why it could not be loaded
    if (loaded) {
      setApplication(loaded)
      setDialog(next)
    }
  }

  const dialogProps = { onClose: () => setDialog(undefined), finalFocus }

  return (
    <Row wrap>
      <Button
        size='small'
        variant='outlined'
        icon={<CheckIcon />}
        loading={loading === 'accept'}
        onClick={(event) => void openDialog('accept', event.currentTarget)}
      >
        Accept applicant
      </Button>
      <Button
        size='small'
        variant='outlined'
        severity='danger'
        icon={<XIcon />}
        loading={loading === 'reject'}
        onClick={(event) => void openDialog('reject', event.currentTarget)}
      >
        Reject applicant
      </Button>
      {application && (
        <>
          <AcceptApplicationDialog
            {...dialogProps}
            application={application}
            opened={dialog === 'accept'}
            onAccepted={() => onAcceptSuccessfull?.()}
          />
          <RejectApplicationDialog
            {...dialogProps}
            application={application}
            opened={dialog === 'reject'}
            onRejected={() => onAcceptSuccessfull?.()}
          />
        </>
      )}
    </Row>
  )
}

export default AcceptApplicantModal
