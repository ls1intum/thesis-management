import type { RefObject } from 'react'
import { useId } from 'react'
import { Button } from '@tumaet/ui-react'
import { ApiError } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { Modal, ModalBody } from '@/core/ui/Modal'
import {
  useLoadedThesisContext,
  useThesisUpdateAction,
} from '@/thesis/providers/ThesisProvider/hooks'
import type { IThesis } from '@/thesis/requests/responses/thesis'

interface ICloseThesisModalProps {
  opened: boolean
  onClose: () => void
  finalFocus?: RefObject<HTMLElement | null>
}

/** Asks before it closes the thesis (state DROPPED OUT). */
const CloseThesisModal = ({ opened, onClose, finalFocus }: ICloseThesisModalProps) => {
  const { thesis } = useLoadedThesisContext()
  const textId = useId()

  const [closing, closeThesis] = useThesisUpdateAction(async () => {
    const response = await doRequest<IThesis>(`/v2/theses/${thesis.thesisId}`, {
      method: 'DELETE',
      requiresAuth: true,
    })

    if (!response.ok) {
      throw new ApiError(response)
    }
    onClose()
    return response.data
  }, 'Thesis closed successfully')

  return (
    <Modal
      title='Close thesis?'
      opened={opened}
      onClose={onClose}
      finalFocus={finalFocus}
      role='alertdialog'
      describedBy={textId}
      busy={closing}
    >
      <ModalBody
        actions={
          <>
            <Button severity='secondary' variant='outlined' disabled={closing} onClick={onClose}>
              Cancel
            </Button>
            <Button severity='danger' loading={closing} onClick={() => void closeThesis()}>
              Close thesis
            </Button>
          </>
        }
      >
        <p id={textId}>
          The thesis gets the state “Dropped out” and the students are informed by email. To undo
          this, go back to the previous state in the configuration of the thesis.
        </p>
      </ModalBody>
    </Modal>
  )
}

export default CloseThesisModal
