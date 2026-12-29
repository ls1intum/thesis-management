import { useCallback, useEffect, useState } from 'react'
import { useLoggedInUser } from '@/core/hooks/authentication'
import {
  clearFeedbackDraft,
  feedbackDraftKey,
  loadFeedbackDraft,
  saveFeedbackDraft,
} from '@/thesis/pages/ThesisPage/components/ThesisFeedbackRequestButton/feedbackDraft'
import type {
  IEditChange,
  IFeedbackEntry,
} from '@/thesis/pages/ThesisPage/components/ThesisFeedbackRequestButton/feedbackEntry'
import {
  atLeastOne,
  emptyEntry,
  isWritten,
} from '@/thesis/pages/ThesisPage/components/ThesisFeedbackRequestButton/feedbackEntry'
import type { FeedbackType } from '@/thesis/utils/feedbackLabels'

/**
 * Everything in the dialog that is not saved yet: new entries, saved ones that were ticked or
 * unticked, and notes that are not imported. A copy stays in sessionStorage until it is saved or
 * discarded.
 */
export const useFeedbackBatch = (thesisId: string, type: FeedbackType, opened: boolean) => {
  const user = useLoggedInUser()
  const draftKey = feedbackDraftKey(user.userId, thesisId, type)

  const [entries, setEntries] = useState<IFeedbackEntry[]>(() => [emptyEntry()])
  const [editChanges, setEditChanges] = useState<IEditChange[]>([])
  // Notes typed into the import form but not imported yet. They are unsaved work, but saving
  // cannot keep them: only importing turns them into entries.
  const [notes, setNotes] = useState('')
  // When the dialog opened with a draft restored from sessionStorage, the time that draft was saved.
  const [restoredAt, setRestoredAt] = useState<number>()
  // Before the first opening there may be a draft that was not read yet and must not be overwritten.
  const [isLoaded, setIsLoaded] = useState(false)

  const writtenEntries = entries.filter(isWritten)
  const hasPendingNotes = notes.trim().length > 0
  const hasSavableWork = writtenEntries.length > 0 || editChanges.length > 0
  const hasUnsavedWork = hasSavableWork || hasPendingNotes

  /** Restores what was left unsaved here before (#1472), such as by a navigation or a reload. */
  const load = () => {
    const draft = loadFeedbackDraft<IFeedbackEntry, IEditChange>(draftKey)

    setEntries(atLeastOne(draft?.entries ?? []))
    setEditChanges(draft?.editChanges ?? [])
    setNotes(draft?.notes ?? '')
    setRestoredAt(draft?.savedAt)
    setIsLoaded(true)

    return draft
  }

  const clear = () => {
    setEntries([emptyEntry()])
    setEditChanges([])
    setNotes('')
    setRestoredAt(undefined)
    clearFeedbackDraft(draftKey)
  }

  // Also while the dialog is closed: the drafts of an AI review can arrive later
  useEffect(() => {
    if (!isLoaded) {
      return
    }

    if (hasUnsavedWork) {
      saveFeedbackDraft<IFeedbackEntry, IEditChange>(draftKey, {
        entries: entries.filter(isWritten),
        editChanges,
        notes,
      })
    } else {
      clearFeedbackDraft(draftKey)
    }
  }, [isLoaded, draftKey, entries, editChanges, notes, hasUnsavedWork])

  // Reloading restores the draft, but closing the tab ends sessionStorage too, so ask before the
  // page is left while the dialog holds unsaved work.
  useEffect(() => {
    if (!opened || !hasUnsavedWork) {
      return
    }

    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
    }
    window.addEventListener('beforeunload', warnBeforeUnload)

    return () => window.removeEventListener('beforeunload', warnBeforeUnload)
  }, [opened, hasUnsavedWork])

  const updateEntry = useCallback(
    (key: string, patch: Partial<IFeedbackEntry>) =>
      setEntries((prev) =>
        prev.map((entry) => (entry.key === key ? { ...entry, ...patch } : entry)),
      ),
    [],
  )

  /** Adds entries in place of the empty one they would otherwise sit below. */
  const appendEntries = (added: IFeedbackEntry[]) =>
    setEntries((prev) => atLeastOne([...prev.filter(isWritten), ...added]))

  return {
    entries,
    writtenEntries,
    setEntries,
    updateEntry,
    appendEntries,
    addEntry: () => setEntries((prev) => [...prev, emptyEntry()]),
    removeEntry: (key: string) =>
      setEntries((prev) => atLeastOne(prev.filter((entry) => entry.key !== key))),
    editChanges,
    setEditChanges,
    notes,
    setNotes,
    restoredAt,
    hasPendingNotes,
    hasSavableWork,
    hasUnsavedWork,
    load,
    clear,
  }
}

export type FeedbackBatch = ReturnType<typeof useFeedbackBatch>
