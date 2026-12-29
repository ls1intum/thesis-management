import type { RefObject } from 'react'
import { useId, useRef, useState } from 'react'
import { Button } from '@tumaet/ui-react'
import { useApplicationsContext } from '@/core/application/providers/ApplicationsProvider/hooks'
import type { IApplication } from '@/core/application/requests/responses/application'
import { ApplicationState } from '@/core/application/requests/responses/application'
import DeleteButton from '@/core/components/DeleteButton/DeleteButton'
import { useHasGroupAccess } from '@/core/hooks/authentication'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { Modal, ModalBody } from '@/core/ui/Modal'
import { formatUser } from '@/core/utils/format'
import { showSimpleError, showSimpleSuccess } from '@/core/utils/notification'

interface IApplicationDeleteButtonProps {
  application: IApplication
  onDelete: () => void
  /** Gets the focus after the deletion, because the button is gone then. */
  afterDeletion: RefObject<HTMLElement | null>
}

/** Offers admins to delete an application, after a question. */
const ApplicationDeleteButton = (props: IApplicationDeleteButtonProps) => {
  const { application, onDelete, afterDeletion } = props
  const { applicationId } = application

  const isAdmin = useHasGroupAccess('admin')
  const { removeApplication } = useApplicationsContext()

  /** The application the question is about: another one may take its place while the question is open. */
  const [questionedId, setQuestionedId] = useState<string>()
  const [loading, setLoading] = useState(false)
  const finalFocus = useRef<HTMLElement>(null)
  const questionId = useId()

  const close = () => setQuestionedId(undefined)

  if (!isAdmin) {
    return null
  }

  const deleteApplication = async () => {
    setLoading(true)

    try {
      const response = await doRequest<void>(`/v2/applications/${applicationId}`, {
        method: 'DELETE',
        requiresAuth: true,
      })

      if (response.ok) {
        showSimpleSuccess('Application deleted successfully')
        finalFocus.current = afterDeletion.current
        close()
        removeApplication(applicationId)
        onDelete()
      } else {
        showSimpleError(getApiResponseErrorMessage(response))
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <DeleteButton
        label='Delete application'
        blockedBy={
          application.state === ApplicationState.ACCEPTED
            ? 'Accepted applications cannot be deleted because they are linked to a thesis'
            : undefined
        }
        onClick={() => {
          finalFocus.current = null
          setQuestionedId(applicationId)
        }}
      />
      <Modal
        title='Delete application?'
        opened={questionedId === applicationId}
        onClose={close}
        role='alertdialog'
        describedBy={questionId}
        busy={loading}
        finalFocus={finalFocus}
      >
        <ModalBody
          actions={
            <>
              <Button severity='secondary' variant='outlined' disabled={loading} onClick={close}>
                Cancel
              </Button>
              <Button severity='danger' loading={loading} onClick={() => void deleteApplication()}>
                Delete application
              </Button>
            </>
          }
        >
          <p id={questionId}>
            The application of {formatUser(application.user) || 'Unknown person'} is permanently
            deleted, including its reviews. This cannot be undone.
          </p>
        </ModalBody>
      </Modal>
    </>
  )
}

export default ApplicationDeleteButton
