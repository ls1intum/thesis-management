import { useState } from 'react'
import type { ButtonProps } from '@tumaet/ui-react'
import { Button } from '@tumaet/ui-react'
import { ApiError } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { Modal } from '@/core/ui/Modal'
import EntriesForm from '@/thesis/pages/ThesisPage/components/ThesisFeedbackRequestButton/EntriesForm'
import ImportNotesForm from '@/thesis/pages/ThesisPage/components/ThesisFeedbackRequestButton/ImportNotesForm'
import UnsavedChangesQuestion from '@/thesis/pages/ThesisPage/components/ThesisFeedbackRequestButton/UnsavedChangesQuestion'
import { useAiDrafts } from '@/thesis/pages/ThesisPage/components/ThesisFeedbackRequestButton/useAiDrafts'
import { useEntryClassification } from '@/thesis/pages/ThesisPage/components/ThesisFeedbackRequestButton/useEntryClassification'
import { useFeedbackBatch } from '@/thesis/pages/ThesisPage/components/ThesisFeedbackRequestButton/useFeedbackBatch'
import { useNotesImport } from '@/thesis/pages/ThesisPage/components/ThesisFeedbackRequestButton/useNotesImport'
import {
  useLoadedThesisContext,
  useThesisUpdateAction,
} from '@/thesis/providers/ThesisProvider/hooks'
import type { IThesis } from '@/thesis/requests/responses/thesis'
import type { FeedbackType } from '@/thesis/utils/feedbackLabels'

interface IThesisFeedbackRequestButtonProps {
  type: FeedbackType
  variant?: ButtonProps['variant']
}

/** Button and dialog to request changes from the student, written by hand or drafted by the AI. */
const ThesisFeedbackRequestButton = ({ type, variant }: IThesisFeedbackRequestButtonProps) => {
  const { thesis } = useLoadedThesisContext()
  const { thesisId } = thesis
  const feedback = thesis.feedback ?? []

  const [opened, setOpened] = useState(false)
  const [importsNotes, setImportsNotes] = useState(false)
  const [asksToDiscard, setAsksToDiscard] = useState(false)

  // The state stays here and not in the content of the dialog, so that a review which is still
  // running when the dialog closes can add its drafts
  const batch = useFeedbackBatch(thesisId, type, opened)
  const classification = useEntryClassification(thesisId, batch.entries, batch.setEntries)
  const aiDrafts = useAiDrafts(thesisId, type, batch.appendEntries)
  const notesImport = useNotesImport(thesisId, (imported) => {
    batch.appendEntries(imported)
    batch.setNotes('')
    setImportsNotes(false)
  })

  const open = () => {
    const draft = batch.load()
    setImportsNotes(Boolean(draft?.notes.trim()))
    setAsksToDiscard(false)
    setOpened(true)
  }

  const close = () => {
    notesImport.cancel()
    aiDrafts.clearReview()
    setOpened(false)
  }

  const [saving, save] = useThesisUpdateAction(async () => {
    // A restored draft can hold a check-off for feedback that was deleted since; its request
    // would fail the whole save.
    const existingIds = new Set(feedback.map((item) => item.feedbackId))
    for (const { feedbackId, completed } of batch.editChanges) {
      if (!existingIds.has(feedbackId)) {
        continue
      }
      const response = await doRequest<IThesis>(
        `/v2/theses/${thesisId}/feedback/${feedbackId}/${completed ? 'complete' : 'request'}`,
        { method: 'PUT', requiresAuth: true },
      )
      if (!response.ok) {
        throw new ApiError(response)
      }
    }

    const response = await doRequest<IThesis>(`/v2/theses/${thesisId}/feedback`, {
      method: 'POST',
      requiresAuth: true,
      data: {
        type,
        requestedChanges: batch.writtenEntries.map((entry) => ({
          feedback: entry.feedback.trim(),
          completed: false,
          category: entry.category || null,
          severity: entry.severity || null,
          source: entry.source,
          followsUpId: entry.followsUpId ?? null,
          deferredToSupervisor: entry.deferredToSupervisor ?? false,
          documentVersionId: entry.documentVersionId ?? null,
        })),
      },
    })

    if (!response.ok) {
      throw new ApiError(response)
    }
    batch.clear()
    close()
    return response.data
  }, 'Changes requested successfully')

  const requestClose = () => {
    if (asksToDiscard) {
      setAsksToDiscard(false)
    } else if (batch.hasUnsavedWork) {
      setAsksToDiscard(true)
    } else {
      close()
    }
  }

  const title = importsNotes ? 'Import notes' : 'Request changes'

  return (
    <>
      <Button variant={variant} onClick={open}>
        Request changes
      </Button>
      <Modal
        title={asksToDiscard ? 'Unsaved changes' : title}
        opened={opened}
        onClose={requestClose}
        size='medium'
        busy={saving}
        closeOnOutsideClick={false}
      >
        {/* The question wins over the notes: it is what closing the dialog raises, and it would
            otherwise be invisible behind them. */}
        {asksToDiscard ? (
          <UnsavedChangesQuestion
            hasPendingNotes={batch.hasPendingNotes}
            onKeepEditing={() => setAsksToDiscard(false)}
            onSave={() => {
              setAsksToDiscard(false)
              void save()
            }}
            onDiscard={() => {
              aiDrafts.cancel()
              batch.clear()
              close()
            }}
          />
        ) : importsNotes ? (
          <ImportNotesForm
            notes={batch.notes}
            onChange={batch.setNotes}
            importing={notesImport.importing}
            onImport={notesImport.importNotes}
            onCancel={() => {
              notesImport.cancel()
              batch.setNotes('')
              setImportsNotes(false)
            }}
          />
        ) : (
          <EntriesForm
            type={type}
            feedback={feedback}
            batch={batch}
            classification={classification}
            aiDrafts={aiDrafts}
            saving={saving}
            onImportNotes={() => setImportsNotes(true)}
            onDiscard={() => {
              aiDrafts.clearReview()
              batch.clear()
            }}
            onCancel={requestClose}
            onSave={save}
          />
        )}
      </Modal>
    </>
  )
}

export default ThesisFeedbackRequestButton
