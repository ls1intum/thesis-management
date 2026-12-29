import type { Dispatch, SetStateAction } from 'react'
import { useEffect, useRef, useState } from 'react'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { showSimpleError } from '@/core/utils/notification'
import type { IFeedbackEntry } from '@/thesis/pages/ThesisPage/components/ThesisFeedbackRequestButton/feedbackEntry'
import { isWritten } from '@/thesis/pages/ThesisPage/components/ThesisFeedbackRequestButton/feedbackEntry'
import type {
  ThesisFeedbackCategory,
  ThesisFeedbackSeverity,
} from '@/thesis/requests/responses/thesis'

interface IFeedbackClassification {
  category?: ThesisFeedbackCategory | null
  severity?: ThesisFeedbackSeverity | null
}

/**
 * What a suggestion may write. 'replace' overwrites both labels, as the wand of an entry offers.
 * 'fill-missing' only fills a label that is still empty, leaving the instructor's own picks alone;
 * that is what the bulk sweep does.
 */
type IClassifyMode = 'replace' | 'fill-missing'

/**
 * What became of one classification: applied, dropped because the entry's text changed while the
 * request was running, or a failure with a message to show.
 */
type IClassifyOutcome =
  | { classified: true }
  | { classified: false; superseded: true }
  | { classified: false; reason: string }

const NO_SUGGESTION_MESSAGE =
  'The AI could not classify this entry. Please select the values manually.'

/** Lets the AI suggest category and severity of entries. */
export const useEntryClassification = (
  thesisId: string,
  entries: IFeedbackEntry[],
  setEntries: Dispatch<SetStateAction<IFeedbackEntry[]>>,
) => {
  // Keys of the entries currently being classified. A set rather than a single key so two rows
  // classified back to back each keep their own spinner until their own request returns.
  const [classifyingKeys, setClassifyingKeys] = useState<ReadonlySet<string>>(() => new Set())
  const [classifyingAll, setClassifyingAll] = useState(false)
  // The rows as they stand right now, readable from an async callback that started before the
  // instructor's latest edit. Classification uses it to tell a still-matching row from a rewritten
  // one; render always reads `entries` itself.
  const entriesRef = useRef<IFeedbackEntry[]>(entries)

  useEffect(() => {
    entriesRef.current = entries
  }, [entries])

  // Entries worth spending a classification call on: written, but still missing at least one of
  // the two labels. Imported notes are the usual source of these.
  const unclassified = entries.filter(
    (entry) => isWritten(entry) && (!entry.category || !entry.severity),
  )

  /**
   * Asks the server to classify one entry and applies whichever of category and severity the AI
   * committed to. The text itself is never touched, only the two labels the instructor would
   * otherwise pick by hand, so the entry stays a human-authored one.
   *
   * `mode` decides what a suggestion may touch. A wand click is aimed at one row, so it replaces
   * both labels: the instructor asked this row to be classified and expects an answer. "Classify
   * all" sweeps rows that are merely missing one of the two, so it only fills what is still empty:
   * silently replacing a label the instructor chose themselves is not what that button offers.
   *
   * Reports the outcome instead of notifying: a single wand click surfaces its own failure right
   * away, while "Classify all" collects them into one message rather than stacking a notification
   * per entry.
   */
  const classify = async (
    entry: IFeedbackEntry,
    mode: IClassifyMode,
  ): Promise<IClassifyOutcome> => {
    const feedback = entry.feedback.trim()
    if (!feedback) {
      return { classified: false, reason: NO_SUGGESTION_MESSAGE }
    }

    setClassifyingKeys((prev) => new Set(prev).add(entry.key))
    try {
      const response = await doRequest<IFeedbackClassification>('/v2/ai-review/classify-feedback', {
        method: 'POST',
        requiresAuth: true,
        data: { thesisId, feedback },
      })

      if (!response.ok) {
        return { classified: false, reason: getApiResponseErrorMessage(response) }
      }

      const { category, severity } = response.data
      if (!category && !severity) {
        return { classified: false, reason: NO_SUGGESTION_MESSAGE }
      }

      // The text stays editable while the request runs, and these labels describe the text that
      // was sent. An entry rewritten in the meantime is left alone: labelling the new text with
      // the old text's verdict would be worse than not labelling it at all. The same condition
      // guards the write itself, so a row can never take a suggestion meant for text it no longer
      // holds.
      const current = entriesRef.current.find((row) => row.key === entry.key)
      if (current?.feedback.trim() !== feedback) {
        return { classified: false, superseded: true }
      }

      // In 'fill-missing' mode a label the row already carries is the instructor's own pick and
      // stays untouched, which can leave nothing for the suggestion to do. That is a suggestion
      // this row did not get, not a success: the field that sent it into the sweep is still empty.
      const fills = <T>(value: T | null | undefined, chosen: string): value is T =>
        Boolean(value) && (mode === 'replace' || !chosen)
      if (!fills(category, current.category) && !fills(severity, current.severity)) {
        return { classified: false, reason: NO_SUGGESTION_MESSAGE }
      }

      // NON_EMPTY serialization drops a field the AI left open; keep whatever is already selected
      // rather than clearing it. Re-checked against the row as it stands now, since the instructor
      // may have picked a label while the request was in flight.
      setEntries((prev) =>
        prev.map((row) =>
          row.key === entry.key && row.feedback.trim() === feedback
            ? {
                ...row,
                ...(fills(category, row.category) ? { category } : {}),
                ...(fills(severity, row.severity) ? { severity } : {}),
              }
            : row,
        ),
      )
      return { classified: true }
    } finally {
      setClassifyingKeys((prev) => {
        const next = new Set(prev)
        next.delete(entry.key)
        return next
      })
    }
  }

  const classifyEntry = async (entry: IFeedbackEntry) => {
    const outcome = await classify(entry, 'replace')
    if (outcome.classified) {
      return
    }

    showSimpleError(
      'superseded' in outcome
        ? 'You changed this entry while the AI was classifying it, so the suggestion was discarded.'
        : outcome.reason,
    )
  }

  /**
   * Classifies every entry that still lacks a category or a severity, in one go. Imported notes
   * routinely arrive without labels, because a terse note often does not say enough for the split
   * to judge it, and labelling a whole reading pass one wand click at a time is the tedious part.
   *
   * Entries are classified concurrently; each keeps its own spinner, and the failures are reported
   * once at the end rather than one notification per entry.
   */
  const classifyAll = async () => {
    if (unclassified.length === 0) {
      return
    }

    setClassifyingAll(true)
    try {
      const outcomes = await Promise.all(
        unclassified.map((entry) => classify(entry, 'fill-missing')),
      )

      // Entries the instructor rewrote mid-flight count as neither successes nor failures: they
      // were deliberately left alone, so reporting them as unclassifiable would be a lie.
      const reasons = outcomes.flatMap((outcome) =>
        !outcome.classified && 'reason' in outcome ? [outcome.reason] : [],
      )
      const applied = outcomes.filter((outcome) => outcome.classified).length
      const attempted = applied + reasons.length

      if (reasons.length === 0) {
        return
      }
      if (attempted === 1) {
        showSimpleError(reasons[0])
      } else if (reasons.length === attempted) {
        showSimpleError(
          'The AI could not classify any of these entries. Please select the values manually.',
        )
      } else {
        showSimpleError(
          `The AI could not classify ${reasons.length} of ${attempted} entries. Please select those values manually.`,
        )
      }
    } finally {
      setClassifyingAll(false)
    }
  }

  return {
    hasUnclassified: unclassified.length > 0,
    classifyingAll,
    isClassifying: (entry: IFeedbackEntry) => classifyingKeys.has(entry.key),
    classifyEntry,
    classifyAll,
  }
}

export type EntryClassification = ReturnType<typeof useEntryClassification>
