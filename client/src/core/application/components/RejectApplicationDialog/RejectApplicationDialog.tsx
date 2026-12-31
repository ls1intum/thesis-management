import type { RefObject } from 'react'
import { useEffect, useRef, useState } from 'react'
import { PlusIcon } from '@phosphor-icons/react'
import { Button } from '@tumaet/ui-react'
import { useApplicationsContextUpdater } from '@/core/application/providers/ApplicationsProvider/hooks'
import type { IApplication } from '@/core/application/requests/responses/application'
import { useForm } from '@/core/hooks/form'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { CheckboxField } from '@/core/ui/CheckboxField'
import { Modal, ModalBody } from '@/core/ui/Modal'
import { RadioField } from '@/core/ui/RadioField'
import { Stack } from '@/core/ui/Stack'
import { TextareaField } from '@/core/ui/TextareaField'
import { formatUser } from '@/core/utils/format'
import { showSimpleError, showSimpleSuccess } from '@/core/utils/notification'

// The server accepts up to this many characters (ApplicationController).
const MAX_MESSAGE_LENGTH = 2000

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

interface IRejectValues {
  reason: string
  notifyUser: boolean
  message: string
}

/** The message is a part of the email: without an email there is none. */
const messageOf = ({ notifyUser, message }: IRejectValues) => (notifyUser ? message.trim() : '')

const validate = (values: IRejectValues) => ({
  message:
    messageOf(values).length > MAX_MESSAGE_LENGTH
      ? `Use at most ${MAX_MESSAGE_LENGTH} characters.`
      : undefined,
})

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
      hint: 'This also rejects all other applications of this student to the same research group that are not assessed yet.',
    },
  ]

  const { field, values, setValue, submitting, onSubmit } = useForm<IRejectValues>({
    initialValues: { reason: reasons[0].value, notifyUser: true, message: '' },
    validate,
  })

  const [writesMessage, setWritesMessage] = useState(false)
  const messageArea = useRef<HTMLDivElement>(null)

  // The button that had the focus is gone
  useEffect(() => {
    if (writesMessage) {
      messageArea.current?.querySelector('textarea')?.focus()
    }
  }, [writesMessage])

  const reject = async (submitted: IRejectValues) => {
    const { reason, notifyUser } = submitted
    const message = messageOf(submitted)

    const response = await doRequest<IApplication[]>(
      `/v2/applications/${application.applicationId}/reject`,
      {
        method: 'PUT',
        requiresAuth: true,
        data: { reason, notifyUser, ...(message && { message }) },
      },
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
      // Only a message is work that could get lost
      unsaved={writesMessage ? messageOf(values) !== '' : undefined}
      submitting={submitting}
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
      <Stack gap='sm'>
        <CheckboxField
          label='Notify student'
          hint='The student gets an email that depends on the reason.'
          checked={values.notifyUser}
          onChange={(notifyUser) => setValue('notifyUser', notifyUser)}
        />
        {values.notifyUser && (
          <div ref={messageArea}>
            {writesMessage ? (
              <TextareaField
                label='Personal message'
                hint='Added to the email to the student.'
                {...field('message')}
              />
            ) : (
              <Button
                variant='text'
                severity='secondary'
                size='small'
                icon={<PlusIcon />}
                onClick={() => setWritesMessage(true)}
              >
                Add a personal message
              </Button>
            )}
          </div>
        )}
      </Stack>
    </ModalBody>
  )
}
