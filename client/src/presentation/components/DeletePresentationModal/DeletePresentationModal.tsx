import { useId } from 'react'
import { Button } from '@tumaet/ui-react'
import { ApiError } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { Modal, ModalBody } from '@/core/ui/Modal'
import type { IPresentationDialogProps } from '@/presentation/utils/presentation'
import { informedPeople } from '@/presentation/utils/presentation'
import { useThesisUpdateAction } from '@/thesis/providers/ThesisProvider/hooks'
import type { IThesis } from '@/thesis/requests/responses/thesis'

interface IDeletePresentationModalProps extends IPresentationDialogProps {
  hasNote: boolean
}

export const DeletePresentationModal = (props: IDeletePresentationModalProps) => {
  const { presentation, hasNote, opened, onClose, onChange, finalFocus } = props
  const { state, visibility, scheduledAt } = presentation

  const textId = useId()

  const [deleting, deletePresentation] = useThesisUpdateAction(async () => {
    const response = await doRequest<IThesis>(
      `/v2/theses/${presentation.thesisId}/presentations/${presentation.presentationId}`,
      { method: 'DELETE', requiresAuth: true },
    )

    if (!response.ok) {
      throw new ApiError(response)
    }

    onClose()
    onChange?.()
    return response.data
  }, 'Presentation deleted')

  const informed = informedPeople(state, visibility, new Date(scheduledAt))

  return (
    <Modal
      title='Delete presentation'
      opened={opened}
      onClose={onClose}
      finalFocus={finalFocus}
      role='alertdialog'
      describedBy={textId}
      busy={deleting}
    >
      <ModalBody
        actions={
          <>
            <Button severity='secondary' variant='outlined' disabled={deleting} onClick={onClose}>
              Cancel
            </Button>
            <Button severity='danger' loading={deleting} onClick={() => void deletePresentation()}>
              Delete presentation
            </Button>
          </>
        }
      >
        <p id={textId}>
          The presentation{hasNote && ' and its note'} will be deleted. This cannot be undone.
          {informed && ` ${informed} get an email that it does not take place.`}
        </p>
      </ModalBody>
    </Modal>
  )
}
