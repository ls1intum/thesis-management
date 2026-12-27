import { useId, useState } from 'react'
import { Button } from '@tumaet/ui-react'
import { useApplicationsContext } from '@/core/application/providers/ApplicationsProvider/hooks'
import type { IApplication } from '@/core/application/requests/responses/application'
import { ApplicationState } from '@/core/application/requests/responses/application'
import DeleteButton from '@/core/components/DeleteButton/DeleteButton'
import { useHasGroupAccess } from '@/core/hooks/authentication'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { Modal, ModalBody } from '@/core/ui/Modal'
import { showSimpleError, showSimpleSuccess } from '@/core/utils/notification'

interface IApplicationDeleteButtonProps {
  application: IApplication
  onDelete: () => void
}

/** Offers admins to delete an application, after a question. */
const ApplicationDeleteButton = (props: IApplicationDeleteButtonProps) => {
  const { application, onDelete } = props

  const isAdmin = useHasGroupAccess('admin')
  const { removeApplication } = useApplicationsContext()

  const [opened, setOpened] = useState(false)
  const [loading, setLoading] = useState(false)
  const questionId = useId()

  if (!isAdmin) {
    return null
  }

  const deleteApplication = async () => {
    setLoading(true)

    try {
      const response = await doRequest<void>(`/v2/applications/${application.applicationId}`, {
        method: 'DELETE',
        requiresAuth: true,
      })

      if (response.ok) {
        showSimpleSuccess('Application deleted successfully')
        setOpened(false)
        removeApplication(application.applicationId)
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
        onClick={() => setOpened(true)}
      />
      <Modal
        title='Delete application?'
        opened={opened}
        onClose={() => setOpened(false)}
        role='alertdialog'
        describedBy={questionId}
        busy={loading}
      >
        <ModalBody
          actions={
            <>
              <Button
                severity='secondary'
                variant='outlined'
                disabled={loading}
                onClick={() => setOpened(false)}
              >
                Cancel
              </Button>
              <Button severity='danger' loading={loading} onClick={() => void deleteApplication()}>
                Delete application
              </Button>
            </>
          }
        >
          <p id={questionId}>
            Are you sure you want to permanently delete this application? This action cannot be
            undone.
          </p>
        </ModalBody>
      </Modal>
    </>
  )
}

export default ApplicationDeleteButton
