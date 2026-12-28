import { useState } from 'react'
import { Button } from '@tumaet/ui-react'
import { ApiError } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { Modal, ModalBody } from '@/core/ui/Modal'
import { RichTextField } from '@/core/ui/rich-text/RichTextField'
import type { IPresentationDialogProps } from '@/presentation/utils/presentation'
import { useThesisUpdateAction } from '@/thesis/providers/ThesisProvider/hooks'
import type { IThesis } from '@/thesis/requests/responses/thesis'

interface IPresentationNoteModalProps extends IPresentationDialogProps {
  /** HTML, or an empty string if there is no note yet. */
  note: string
}

export const PresentationNoteModal = (props: IPresentationNoteModalProps) => {
  const { opened, onClose, finalFocus } = props

  return (
    <Modal
      title='Presentation note'
      size='medium'
      opened={opened}
      onClose={onClose}
      finalFocus={finalFocus}
      closeOnOutsideClick={false}
    >
      <NoteForm {...props} />
    </Modal>
  )
}

const NoteForm = ({ presentation, note, onClose, onChange }: IPresentationNoteModalProps) => {
  const [text, setText] = useState(note)

  const [saving, save] = useThesisUpdateAction(async () => {
    const response = await doRequest<IThesis>(
      `/v2/theses/${presentation.thesisId}/presentations/${presentation.presentationId}/note`,
      { method: 'PUT', requiresAuth: true, data: { note: text } },
    )

    if (!response.ok) {
      throw new ApiError(response)
    }

    onClose()
    onChange?.()
    return response.data
  }, 'Presentation note saved')

  return (
    <ModalBody
      unsaved={text !== note}
      submitting={saving}
      onSubmit={() => save()}
      actions={
        <Button type='submit' loading={saving}>
          Save note
        </Button>
      }
    >
      <RichTextField
        label='Presentation note'
        hideLabel
        hint={note ? 'An empty text removes the note.' : undefined}
        value={text}
        onChange={setText}
      />
    </ModalBody>
  )
}
