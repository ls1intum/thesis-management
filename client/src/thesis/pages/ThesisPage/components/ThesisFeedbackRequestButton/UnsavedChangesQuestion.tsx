import { Button } from '@tumaet/ui-react'
import { ModalBody } from '@/core/ui/Modal'

interface IUnsavedChangesQuestionProps {
  /** Saving writes the entries, not the notes: they would be lost. */
  hasPendingNotes: boolean
  onKeepEditing: () => void
  onSave: () => void
  onDiscard: () => void
}

/** Shown in place of the entries when the dialog is closed with unsaved work. */
const UnsavedChangesQuestion = (props: IUnsavedChangesQuestionProps) => {
  const { hasPendingNotes, onKeepEditing, onSave, onDiscard } = props

  return (
    <ModalBody
      actions={
        <>
          <Button severity='danger' variant='text' onClick={onDiscard}>
            Discard
          </Button>
          <Button severity='secondary' variant='outlined' onClick={onKeepEditing}>
            Keep editing
          </Button>
          {!hasPendingNotes && <Button onClick={onSave}>Save and close</Button>}
        </>
      }
    >
      <p>
        {hasPendingNotes
          ? 'Your notes have not been imported yet. Keep editing to import them, or discard them. Notes cannot be saved.'
          : 'The student does not see your changes until you save them.'}
      </p>
    </ModalBody>
  )
}

export default UnsavedChangesQuestion
