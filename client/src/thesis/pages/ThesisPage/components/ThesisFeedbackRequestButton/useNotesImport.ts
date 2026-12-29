import { useRef, useState } from 'react'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { showSimpleError, showSimpleSuccess } from '@/core/utils/notification'
import type {
  IFeedbackEntry,
  IServerDraft,
} from '@/thesis/pages/ThesisPage/components/ThesisFeedbackRequestButton/feedbackEntry'
import { entriesFromDrafts } from '@/thesis/pages/ThesisPage/components/ThesisFeedbackRequestButton/feedbackEntry'
import { ThesisFeedbackSource } from '@/thesis/requests/responses/thesis'

interface IImportedNotes {
  entries?: IServerDraft[]
}

/** Splits notes the instructor took while reading into one entry per issue. */
export const useNotesImport = (
  thesisId: string,
  onImported: (entries: IFeedbackEntry[]) => void,
) => {
  const [importing, setImporting] = useState(false)
  // Identifies the import request whose answer the form is still waiting for. Bumped by every exit
  // from the form, so an answer that arrives afterwards can be recognised as stale.
  const token = useRef(0)

  /** Abandons a pending import so its answer can no longer change anything. */
  const cancel = () => {
    token.current += 1
    setImporting(false)
  }

  /**
   * A line raising two issues becomes two entries, several lines about one issue become one, and a
   * note too terse to label arrives without category and severity. The wand, or "Classify all",
   * fills those in afterwards.
   */
  const importNotes = async (notes: string) => {
    // A split takes a while, so the form can be cancelled or the dialog closed before the answer
    // arrives. Appending entries, or clearing the field, after the instructor walked away would
    // undo a deliberate cancellation.
    const current = ++token.current

    setImporting(true)
    try {
      const response = await doRequest<IImportedNotes>('/v2/ai-review/import-notes', {
        method: 'POST',
        requiresAuth: true,
        data: { thesisId, notes },
      })

      if (token.current !== current) {
        return
      }

      if (!response.ok) {
        showSimpleError(getApiResponseErrorMessage(response))
        return
      }

      // NON_EMPTY serialization drops the list entirely when the notes held no feedback at all.
      const imported = response.data.entries ?? []
      if (imported.length === 0) {
        showSimpleError('No feedback entries were found in these notes.')
        return
      }

      showSimpleSuccess(
        imported.length === 1
          ? 'Added 1 entry from your notes.'
          : `Added ${imported.length} entries from your notes.`,
      )
      onImported(entriesFromDrafts(imported, ThesisFeedbackSource.HUMAN))
    } finally {
      if (token.current === current) {
        setImporting(false)
      }
    }
  }

  return { importing, importNotes, cancel }
}
