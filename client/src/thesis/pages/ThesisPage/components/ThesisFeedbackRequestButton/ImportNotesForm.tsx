import { useState } from 'react'
import { Button } from '@tumaet/ui-react'
import { ModalBody } from '@/core/ui/Modal'
import { TextareaField } from '@/core/ui/TextareaField'

interface IImportNotesFormProps {
  notes: string
  onChange: (notes: string) => void
  importing: boolean
  onImport: (notes: string) => unknown
  onCancel: () => void
}

/**
 * Form to paste notes that were taken while reading. It takes the place of the entries, so there
 * are never two dialogs on top of each other.
 */
const ImportNotesForm = (props: IImportNotesFormProps) => {
  const { notes, onChange, importing, onImport, onCancel } = props

  const [showsError, setShowsError] = useState(false)

  return (
    <ModalBody
      onSubmit={() => {
        if (notes.trim()) {
          return onImport(notes.trim())
        }
        setShowsError(true)
      }}
      actions={
        <>
          <Button severity='secondary' variant='outlined' onClick={onCancel}>
            Cancel
          </Button>
          <Button type='submit' loading={importing}>
            Import
          </Button>
        </>
      }
    >
      <p>
        Paste the notes you took while reading. They are split into one entry per issue: a line with
        two problems becomes two entries. An entry gets a category and a severity if the note says
        enough to judge it. Nothing is saved until you request the changes.
      </p>
      <TextareaField
        label='Your notes'
        placeholder={'p. 4 fig 3 unreadable, and Smith is not cited\nch 4 too thin\n…'}
        rows={8}
        value={notes}
        // Locked while the split runs: the entries that come back describe the text that was sent,
        // so edits made in the meantime would silently be thrown away with it.
        disabled={importing}
        onChange={onChange}
        error={showsError && !notes.trim() ? 'Paste or type your notes.' : undefined}
      />
    </ModalBody>
  )
}

export default ImportNotesForm
