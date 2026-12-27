import type { RefObject } from 'react'
import { Button } from '@tumaet/ui-react'
import { useApplicationsContextUpdater } from '@/core/application/providers/ApplicationsProvider/hooks'
import type { IApplication } from '@/core/application/requests/responses/application'
import { useForm } from '@/core/hooks/form'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { CheckboxField } from '@/core/ui/CheckboxField'
import { Modal, ModalBody } from '@/core/ui/Modal'
import { RadioField } from '@/core/ui/RadioField'
import { formatUser } from '@/core/utils/format'
import { showSimpleError, showSimpleSuccess } from '@/core/utils/notification'

interface IRejectApplicationDialogProps {
  application: IApplication
  opened: boolean
  onClose: () => void
  /** Called with the rejected application. */
  onRejected: (application: IApplication) => unknown
  finalFocus?: RefObject<HTMLElement | null>
}

/** Asks for the reason and rejects an application. */
export const RejectApplicationDialog = (props: IRejectApplicationDialogProps) => {
  const { application, opened, onClose, onRejected, finalFocus } = props

  return (
    <Modal title='Reject application' opened={opened} onClose={onClose} finalFocus={finalFocus}>
      <RejectForm application={application} onClose={onClose} onRejected={onRejected} />
    </Modal>
  )
}

type RejectFormProps = Pick<IRejectApplicationDialogProps, 'application' | 'onClose' | 'onRejected'>

const RejectForm = ({ application, onClose, onRejected }: RejectFormProps) => {
  const updateApplicationContext = useApplicationsContextUpdater()

  const reasons = [
    application.topic
      ? { value: 'FAILED_TOPIC_REQUIREMENTS', label: 'Topic requirements not met' }
      : { value: 'TITLE_NOT_INTERESTING', label: 'Suggested topic is not interesting' },
    { value: 'NO_CAPACITY', label: 'No capacity at the moment' },
    {
      value: 'FAILED_STUDENT_REQUIREMENTS',
      label: 'General requirements not met',
      hint: 'This also rejects all other applications of this student that are not assessed yet.',
    },
  ]

  const { field, values, setValue, submitting, onSubmit } = useForm({
    initialValues: { reason: reasons[0].value, notifyUser: true },
  })

  const reject = async ({ reason, notifyUser }: { reason: string; notifyUser: boolean }) => {
    const response = await doRequest<IApplication[]>(
      `/v2/applications/${application.applicationId}/reject`,
      { method: 'PUT', requiresAuth: true, data: { reason, notifyUser } },
    )

    if (!response.ok) {
      showSimpleError(getApiResponseErrorMessage(response))
      return
    }

    showSimpleSuccess('Application rejected successfully')

    for (const item of response.data) {
      updateApplicationContext(item)
      if (item.applicationId === application.applicationId) {
        onRejected(item)
      }
    }
    onClose()
  }

  return (
    <ModalBody
      onSubmit={onSubmit(reject)}
      actions={
        <Button type='submit' severity='danger' loading={submitting}>
          Reject application
        </Button>
      }
    >
      <p>
        Why do you reject the application of {formatUser(application.user) || 'Unknown person'}?
      </p>
      <RadioField label='Reason' required options={reasons} {...field('reason')} />
      <CheckboxField
        label='Notify student'
        hint='The student gets an email that depends on the reason.'
        checked={values.notifyUser}
        onChange={(notifyUser) => setValue('notifyUser', notifyUser)}
      />
    </ModalBody>
  )
}
