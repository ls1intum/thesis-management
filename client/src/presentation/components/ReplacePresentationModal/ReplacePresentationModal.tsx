import type { RefObject } from 'react'
import { Button } from '@tumaet/ui-react'
import { Modal, ModalBody } from '@/core/ui/Modal'
import { MissingAbstract } from '@/presentation/components/ReplacePresentationModal/MissingAbstract'
import { PresentationForm } from '@/presentation/components/ReplacePresentationModal/PresentationForm'
import type { Presentation } from '@/presentation/utils/presentation'
import type { IPublishedThesis, IThesis } from '@/thesis/requests/responses/thesis'

interface IReplacePresentationModalProps {
  opened: boolean
  onClose: () => void
  thesis: IPublishedThesis | IThesis
  /** Without it, a draft is created. */
  presentation?: Presentation
  /** Called after the presentation was saved. */
  onChange?: () => void
  finalFocus?: RefObject<HTMLElement | null>
}

/** Creates the draft of a presentation or changes a presentation. */
const ReplacePresentationModal = (props: IReplacePresentationModalProps) => {
  const { thesis, presentation, opened, onClose, onChange, finalFocus } = props

  return (
    <Modal
      title={presentation ? 'Edit presentation' : 'Create presentation draft'}
      size='medium'
      opened={opened}
      onClose={onClose}
      finalFocus={finalFocus}
      closeOnOutsideClick={false}
    >
      {thesis.abstractText ? (
        <PresentationForm
          thesisId={thesis.thesisId}
          presentation={presentation}
          onClose={onClose}
          onSaved={onChange}
        />
      ) : (
        <ModalBody
          actions={
            <Button severity='secondary' variant='outlined' onClick={onClose}>
              Close
            </Button>
          }
        >
          <MissingAbstract />
        </ModalBody>
      )}
    </Modal>
  )
}

export default ReplacePresentationModal
