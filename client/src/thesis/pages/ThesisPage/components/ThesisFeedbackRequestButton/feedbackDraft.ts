/**
 * Keeps the unsaved state of the "Request Changes" dialog in sessionStorage, so feedback that was
 * typed or imported from notes survives an in-app navigation, the browser's back button or a
 * reload (#1472). sessionStorage ends with the tab, so the feedback text does not linger on a
 * shared computer; closing the tab with unsaved work is caught by a beforeunload warning instead.
 */

export interface IFeedbackDraft<TEntry, TEditChange> {
  entries: TEntry[]
  editChanges: TEditChange[]
  notes: string
  savedAt: number
}

const KEY_PREFIX = 'thesis-feedback-draft'

/** One draft per user, thesis and feedback type, so another account in the same tab never sees it. */
export const feedbackDraftKey = (userId: string, thesisId: string, type: string) =>
  `${KEY_PREFIX}:${userId}:${thesisId}:${type}`

export function loadFeedbackDraft<TEntry, TEditChange>(
  key: string,
): IFeedbackDraft<TEntry, TEditChange> | undefined {
  try {
    const raw = window.sessionStorage.getItem(key)
    if (!raw) {
      return undefined
    }

    const draft = JSON.parse(raw) as Partial<IFeedbackDraft<TEntry, TEditChange>>
    if (
      !Array.isArray(draft.entries) ||
      !Array.isArray(draft.editChanges) ||
      typeof draft.notes !== 'string' ||
      typeof draft.savedAt !== 'number'
    ) {
      window.sessionStorage.removeItem(key)
      return undefined
    }

    return draft as IFeedbackDraft<TEntry, TEditChange>
  } catch {
    // Unreadable (corrupt JSON, storage disabled): behave as if there were no draft.
    return undefined
  }
}

export function saveFeedbackDraft<TEntry, TEditChange>(
  key: string,
  draft: Omit<IFeedbackDraft<TEntry, TEditChange>, 'savedAt'>,
) {
  try {
    window.sessionStorage.setItem(key, JSON.stringify({ ...draft, savedAt: Date.now() }))
  } catch {
    // Storage full or disabled: the dialog still works, only the draft is not kept.
  }
}

export function clearFeedbackDraft(key: string) {
  try {
    window.sessionStorage.removeItem(key)
  } catch {
    // Storage disabled: nothing to clear.
  }
}
