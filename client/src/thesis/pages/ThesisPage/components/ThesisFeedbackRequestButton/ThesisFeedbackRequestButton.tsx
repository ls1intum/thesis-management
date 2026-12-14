import { useEffect, useMemo, useRef, useState } from 'react'
import {
  useLoadedThesisContext,
  useThesisUpdateAction,
} from '@/thesis/providers/ThesisProvider/hooks'
import {
  ActionIcon,
  Alert,
  Badge,
  Box,
  Button,
  Checkbox,
  Divider,
  Group,
  Modal,
  Select,
  Stack,
  Text,
  Textarea,
  Title,
  Tooltip,
} from '@mantine/core'
import { doRequest } from '@/core/requests/request'
import type { IThesis } from '@/thesis/requests/responses/thesis'
import type {
  ThesisFeedbackCategory,
  ThesisFeedbackSeverity,
} from '@/thesis/requests/responses/thesis'
import { ThesisFeedbackSource } from '@/thesis/requests/responses/thesis'
import { ApiError, getApiResponseErrorMessage } from '@/core/requests/handler'
import { ListBullets, MagicWand, Plus, Robot, Trash } from '@phosphor-icons/react'
import { showSimpleError, showSimpleSuccess } from '@/core/utils/notification'
import { GLOBAL_CONFIG } from '@/core/config/global'
import { useReviewProgress } from '@/core/hooks/useReviewProgress'
import AiReviewProgress from '@/thesis/components/AiReviewProgress/AiReviewProgress'
import FeedbackCategoryCounts from '@/thesis/components/FeedbackCategoryCounts/FeedbackCategoryCounts'
import {
  FollowUpBadge,
  ResolvedFeedbackList,
} from '@/thesis/components/FeedbackIteration/FeedbackIteration'
import {
  ASSESSMENT_LABEL,
  countByCategory,
  FEEDBACK_CATEGORY_OPTIONS,
  FEEDBACK_SEVERITY_OPTIONS,
  SEVERITY_COLOR,
  SEVERITY_DESCRIPTION,
} from '@/thesis/utils/feedbackLabels'
import type { AIAssessment } from '@/thesis/utils/feedbackLabels'
import { useLoggedInUser } from '@/core/hooks/authentication'
import { formatDateTime } from '@/core/utils/format'
import {
  clearFeedbackDraft,
  feedbackDraftKey,
  loadFeedbackDraft,
  saveFeedbackDraft,
} from '@/thesis/pages/ThesisPage/components/ThesisFeedbackRequestButton/feedbackDraft'

interface IThesisFeedbackRequestButtonProps {
  type: string
}

interface INewEntry {
  key: string
  feedback: string
  category: ThesisFeedbackCategory | ''
  severity: ThesisFeedbackSeverity | ''
  // Provenance of this row. Manual rows are HUMAN; rows produced by "Generate with AI" are
  // AI_REVIEWED_BY_HUMAN (an AI draft the instructor reviews before saving). Persisted so the
  // feedback overview can badge AI-assisted entries correctly.
  source: ThesisFeedbackSource
  // Set on an AI draft that reports a defect of an earlier, addressed entry as recurring. Carried
  // through to the save so the follow-up stays linked to the entry it follows up.
  followsUpId?: string
  deferredToSupervisor?: boolean
  // The document revision the AI review read. Sent with the save so the draft stays pinned to it
  // even when the student uploads a newer document while the dialog is open.
  documentVersionId?: string
}

interface IEditChange {
  feedbackId: string
  completed: boolean
}

interface IAIDraft {
  feedback: string
  category?: ThesisFeedbackCategory | null
  severity?: ThesisFeedbackSeverity | null
  followsUpId?: string | null
  deferredToSupervisor?: boolean
}

interface IFeedbackClassification {
  category?: ThesisFeedbackCategory | null
  severity?: ThesisFeedbackSeverity | null
}

interface IImportedNotes {
  entries?: IAIDraft[]
}

/**
 * What a suggestion may write. 'replace' overwrites both labels — what the per-entry wand offers.
 * 'fill-missing' only fills a dropdown that is still empty, leaving the instructor's own picks
 * alone; that is what the bulk sweep does.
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

interface IAIPreviewResponse {
  assessment?: AIAssessment
  score?: number | null
  summary?: string
  drafts?: IAIDraft[]
  resolvedFeedbackIds?: string[]
  documentVersionId?: string
}

const NO_SUGGESTION_MESSAGE =
  'The AI could not classify this entry. Please select the values manually.'

const emptyEntry = (): INewEntry => ({
  key: crypto.randomUUID(),
  feedback: '',
  category: '',
  severity: '',
  source: ThesisFeedbackSource.HUMAN,
})

const ThesisFeedbackRequestButton = (props: IThesisFeedbackRequestButtonProps) => {
  const { type } = props

  const { thesis } = useLoadedThesisContext()
  const user = useLoggedInUser()
  const draftKey = feedbackDraftKey(user.userId, thesis.thesisId, type)
  const {
    steps: aiSteps,
    total: aiTotal,
    start: startAiProgress,
    stop: stopAiProgress,
  } = useReviewProgress()

  const [opened, setOpened] = useState(false)
  const [entries, setEntries] = useState<INewEntry[]>([])
  const [editChanges, setEditChanges] = useState<IEditChange[]>([])
  // When the dialog opened with a draft restored from sessionStorage, the time that draft was saved.
  const [restoredDraftAt, setRestoredDraftAt] = useState<number>()
  // False until the opening effect has loaded the draft into state, so the effect that persists the
  // draft cannot overwrite it with the rows left over from the previous time the dialog was open.
  const [draftHydrated, setDraftHydrated] = useState(false)
  const [aiAssessment, setAiAssessment] = useState<IAIPreviewResponse | null>(null)
  const [aiLoading, setAiLoading] = useState(false)
  // Keys of the entries currently being classified. A set rather than a single key so two rows
  // classified back to back each keep their own spinner until their own request returns.
  const [classifyingKeys, setClassifyingKeys] = useState<ReadonlySet<string>>(() => new Set())
  const [bulkClassifying, setBulkClassifying] = useState(false)
  const [showDisregardChanges, setShowDisregardChanges] = useState(false)
  // The offline-notes paste panel. It replaces the modal's content while open, the way the
  // unsaved-changes prompt does, rather than stacking a second modal on top of the first.
  const [showImportNotes, setShowImportNotes] = useState(false)
  const [notes, setNotes] = useState('')
  const [importing, setImporting] = useState(false)
  // Identifies the import request whose answer the panel is still waiting for. Bumped by every
  // exit from the panel, so an answer that arrives afterwards can be recognised as stale.
  const importToken = useRef(0)
  // The rows as they stand right now, readable from an async callback that started before the
  // instructor's latest edit. Classification uses it to tell a still-matching row from a rewritten
  // one; render always reads `entries` itself.
  const entriesRef = useRef<INewEntry[]>(entries)

  useEffect(() => {
    entriesRef.current = entries
  }, [entries])

  /** Abandons a pending import so its answer can no longer change the panel. */
  const cancelImport = () => {
    importToken.current += 1
    setImporting(false)
    setNotes('')
    setShowImportNotes(false)
  }

  useEffect(() => {
    if (opened) {
      // Only touches setters and a ref, all stable for the life of the component, so it needs no
      // place in the dependency list.
      cancelImport()
      setAiAssessment(null)

      // Restore what was left unsaved here before (#1472): a navigation, the back button or a
      // reload would otherwise lose typed and imported feedback without a trace.
      const draft = loadFeedbackDraft<INewEntry, IEditChange>(draftKey)
      if (draft) {
        setEntries(draft.entries.length > 0 ? draft.entries : [emptyEntry()])
        setEditChanges(draft.editChanges)
        setNotes(draft.notes)
        setShowImportNotes(draft.notes.trim().length > 0)
        setRestoredDraftAt(draft.savedAt)
      } else {
        setEntries([emptyEntry()])
        setEditChanges([])
        setRestoredDraftAt(undefined)
      }
      setDraftHydrated(true)
    } else {
      setDraftHydrated(false)
    }
  }, [opened, draftKey])

  const validEntries = useMemo(
    () => entries.filter((entry) => entry.feedback.trim().length > 0),
    [entries],
  )

  const categoryCounts = useMemo(() => countByCategory(aiAssessment?.drafts ?? []), [aiAssessment])

  // Entries worth spending a classification call on: written, but still missing at least one of
  // the two labels. Imported notes are the usual source of these.
  const unclassifiedEntries = useMemo(
    () =>
      entries.filter(
        (entry) => entry.feedback.trim().length > 0 && (!entry.category || !entry.severity),
      ),
    [entries],
  )

  // Notes typed into the panel but not imported yet. They are unsaved work, but saving cannot
  // keep them — only importing turns them into entries.
  const hasPendingNotes = notes.trim().length > 0
  const hasSavableWork = validEntries.length > 0 || editChanges.length > 0
  const hasUnsavedWork = hasSavableWork || hasPendingNotes

  // Keep the unsaved work in sessionStorage while the dialog is open, and drop the draft once
  // nothing is left to keep.
  useEffect(() => {
    if (!opened || !draftHydrated) {
      return
    }

    if (hasUnsavedWork) {
      saveFeedbackDraft<INewEntry, IEditChange>(draftKey, {
        entries: entries.filter((entry) => entry.feedback.trim().length > 0),
        editChanges,
        notes,
      })
    } else {
      clearFeedbackDraft(draftKey)
    }
  }, [opened, draftHydrated, draftKey, entries, editChanges, notes, hasUnsavedWork])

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

  /** Throws the restored or typed draft away and starts over with one empty entry. */
  const discardDraft = () => {
    setEntries([emptyEntry()])
    setEditChanges([])
    setRestoredDraftAt(undefined)
    clearFeedbackDraft(draftKey)
  }

  const updateEntry = (key: string, patch: Partial<INewEntry>) => {
    setEntries((prev) => prev.map((entry) => (entry.key === key ? { ...entry, ...patch } : entry)))
  }

  const removeEntry = (key: string) => {
    setEntries((prev) => {
      const next = prev.filter((entry) => entry.key !== key)
      return next.length === 0 ? [emptyEntry()] : next
    })
  }

  /**
   * Appends rows for drafts the server produced, dropping the empty placeholder row they would
   * otherwise sit below. The source is the caller's to decide: a finding the AI made is
   * AI-authored, whereas an imported note is the instructor's own — the AI only split it up.
   */
  const appendEntries = (
    drafts: IAIDraft[],
    source: ThesisFeedbackSource,
    documentVersionId?: string,
  ) => {
    setEntries((prev) => {
      const cleaned = prev.filter((entry) => entry.feedback.trim().length > 0)
      const newRows: INewEntry[] = drafts.map((draft) => ({
        key: crypto.randomUUID(),
        feedback: draft.feedback ?? '',
        category: draft.category ?? '',
        severity: draft.severity ?? '',
        source,
        followsUpId: draft.followsUpId ?? undefined,
        deferredToSupervisor: draft.deferredToSupervisor ?? false,
        documentVersionId,
      }))
      const merged = [...cleaned, ...newRows]
      return merged.length === 0 ? [emptyEntry()] : merged
    })
  }

  /**
   * Asks the server to classify one entry and applies whichever of category and severity the AI
   * committed to. The text itself is never touched — only the two labels the instructor would
   * otherwise pick by hand — so the entry stays a human-authored one.
   *
   * `mode` decides what a suggestion may touch. A wand click is aimed at one row, so it replaces
   * both labels: the instructor asked this row to be classified and expects an answer. "Classify
   * all" sweeps rows that are merely missing one of the two, so it only fills what is still empty
   * — silently replacing a label the instructor chose themselves is not what that button offers.
   *
   * Reports the outcome instead of notifying: a single wand click surfaces its own failure right
   * away, while "Classify all" collects them into one message rather than stacking a notification
   * per entry.
   */
  const classifyEntry = async (
    entry: INewEntry,
    mode: IClassifyMode = 'replace',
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
        data: {
          thesisId: thesis.thesisId,
          feedback,
        },
      })

      if (!response.ok) {
        return { classified: false, reason: getApiResponseErrorMessage(response) }
      }

      const { category, severity } = response.data
      if (!category && !severity) {
        return { classified: false, reason: NO_SUGGESTION_MESSAGE }
      }

      // The textarea stays editable while the request runs, and these labels describe the text
      // that was sent. An entry rewritten in the meantime is left alone: labelling the new text
      // with the old text's verdict would be worse than not labelling it at all. The same
      // condition guards the write itself, so a row can never take a suggestion meant for text it
      // no longer holds.
      const current = entriesRef.current.find((row) => row.key === entry.key)
      if (current?.feedback.trim() !== feedback) {
        return { classified: false, superseded: true }
      }

      // In 'fill-missing' mode a label the row already carries is the instructor's own pick and
      // stays untouched — which can leave nothing for the suggestion to do. That is a suggestion
      // this row did not get, not a success: the field that sent it into the sweep is still empty.
      const fills = <T,>(value: T | null | undefined, chosen: string): value is T =>
        Boolean(value) && (mode === 'replace' || !chosen)
      if (!fills(category, current.category) && !fills(severity, current.severity)) {
        return { classified: false, reason: NO_SUGGESTION_MESSAGE }
      }

      // NON_EMPTY serialization drops a field the AI left open; keep whatever is already selected
      // for that dropdown rather than clearing it. Re-checked against the row as it stands now,
      // since the instructor may have picked a label while the request was in flight.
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

  const onSuggestClassification = async (entry: INewEntry) => {
    const outcome = await classifyEntry(entry)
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
   * routinely arrive without labels — a terse note often does not say enough for the split to
   * judge it — and labelling a whole reading pass one wand click at a time is the tedious part.
   *
   * Only the empty dropdown is filled. A row can enter the sweep with one label already chosen,
   * and that one is the instructor's own: a button that labels what is missing must not quietly
   * revise what is already there.
   *
   * Entries are classified concurrently; each keeps its own spinner, and the failures are reported
   * once at the end rather than one notification per entry.
   */
  const onClassifyAll = async () => {
    const pending = unclassifiedEntries
    if (pending.length === 0) {
      return
    }

    setBulkClassifying(true)
    try {
      const outcomes = await Promise.all(
        pending.map((entry) => classifyEntry(entry, 'fill-missing')),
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
      setBulkClassifying(false)
    }
  }

  /**
   * Splits the notes the instructor took offline into one entry per issue and appends them to the
   * batch. A line raising two issues becomes two entries, several lines about one issue become
   * one, and a note too terse to label arrives with its dropdowns open — the wand, or "Classify
   * all", fills those in afterwards.
   */
  const onImportNotes = async () => {
    const trimmed = notes.trim()
    if (!trimmed) {
      return
    }

    // A split takes a while, so the panel can be cancelled or the modal closed before the answer
    // arrives. Every such exit bumps the token, and a response that no longer matches is dropped:
    // appending entries — or clearing the field — after the instructor walked away would undo a
    // deliberate cancellation.
    const token = ++importToken.current

    setImporting(true)
    try {
      const response = await doRequest<IImportedNotes>('/v2/ai-review/import-notes', {
        method: 'POST',
        requiresAuth: true,
        data: {
          thesisId: thesis.thesisId,
          notes: trimmed,
        },
      })

      if (importToken.current !== token) {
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

      appendEntries(imported, ThesisFeedbackSource.HUMAN)
      showSimpleSuccess(
        imported.length === 1
          ? 'Added 1 entry from your notes.'
          : `Added ${imported.length} entries from your notes.`,
      )
      setNotes('')
      setShowImportNotes(false)
    } finally {
      if (importToken.current === token) {
        setImporting(false)
      }
    }
  }

  const onGenerateAi = async () => {
    setAiLoading(true)
    const jobId = crypto.randomUUID()
    try {
      // Progress events are not replayed, so the subscription has to be live before the review
      // starts — otherwise the first LLM calls finish unseen.
      await startAiProgress(jobId)

      const response = await doRequest<IAIPreviewResponse>('/v2/ai-review/preview', {
        method: 'POST',
        requiresAuth: true,
        data: {
          thesisId: thesis.thesisId,
          reviewType: type === 'PROPOSAL' ? 'PROPOSAL' : 'THESIS',
          jobId,
        },
      })

      if (response.ok) {
        const drafts = response.data.drafts ?? []
        // AI-drafted rows the instructor reviews before saving are persisted as AI + Instructor.
        appendEntries(
          drafts,
          ThesisFeedbackSource.AI_REVIEWED_BY_HUMAN,
          response.data.documentVersionId,
        )
        setAiAssessment(response.data)
      } else {
        showSimpleError(getApiResponseErrorMessage(response))
      }
    } finally {
      setAiLoading(false)
      stopAiProgress()
    }
  }

  const [saving, onSave] = useThesisUpdateAction(async () => {
    // A restored draft can hold a check-off for feedback that was deleted since; its request
    // would fail the whole save.
    const existingFeedbackIds = new Set((thesis.feedback ?? []).map((change) => change.feedbackId))
    for (const editChange of editChanges.filter((change) =>
      existingFeedbackIds.has(change.feedbackId),
    )) {
      await doRequest<IThesis>(
        `/v2/theses/${thesis.thesisId}/feedback/${editChange.feedbackId}/${editChange.completed ? 'complete' : 'request'}`,
        {
          method: 'PUT',
          requiresAuth: true,
        },
      )
    }

    const response = await doRequest<IThesis>(`/v2/theses/${thesis.thesisId}/feedback`, {
      method: 'POST',
      requiresAuth: true,
      data: {
        type,
        requestedChanges: validEntries.map((entry) => ({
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

    if (response.ok) {
      clearFeedbackDraft(draftKey)
      setRestoredDraftAt(undefined)
      setOpened(false)
      return response.data
    } else {
      throw new ApiError(response)
    }
  }, 'Changes requested successfully')

  // Only offer AI drafting when the feature is enabled server-side; otherwise the preview
  // endpoint is unregistered and the button would 404.
  const supportsAi = GLOBAL_CONFIG.ai_enabled && (type === 'PROPOSAL' || type === 'THESIS')

  // Classification reads the feedback line alone, so unlike a document review it does not depend
  // on an uploaded proposal or thesis and is offered for every feedback type.
  const supportsClassification = GLOBAL_CONFIG.ai_enabled

  return (
    <Button variant='outline' color='red' onClick={() => setOpened(true)}>
      <Modal
        title='Request Changes'
        opened={opened}
        onClose={() => {
          if (!hasUnsavedWork) {
            setOpened(false)
          } else if (!showDisregardChanges) {
            setShowDisregardChanges(true)
          }
        }}
        onClick={(e) => e.stopPropagation()}
        size='xl'
        centered
      >
        {/* The unsaved-changes prompt wins over the import panel: it is what closing the modal
            raises, and it would otherwise be invisible behind the panel. */}
        {showDisregardChanges ? (
          <Stack align='center' gap={'2rem'} w={400} mx='auto'>
            <Stack gap={'0.25rem'} align='center'>
              <Title order={4}>Unsaved changes</Title>
              <Text c='dimmed' ta={'center'}>
                {hasPendingNotes
                  ? 'Your notes have not been imported yet. Import them first, or discard them — saving now would not keep them.'
                  : 'You have unsaved changes. Do you want to discard them or keep editing?'}
              </Text>
            </Stack>

            <Stack gap={'0.25rem'} align='center'>
              <Group gap={'0.5rem'}>
                <Button onClick={() => setShowDisregardChanges(false)} variant='outline'>
                  Keep editing
                </Button>
                <Button
                  loading={saving}
                  // Saving writes the entries, not the notes: with notes still in the panel it
                  // would discard them, and with nothing but notes it would send an empty
                  // request. Import or discard them first.
                  disabled={hasPendingNotes || !hasSavableWork}
                  onClick={() => {
                    onSave()
                    setShowDisregardChanges(false)
                  }}
                >
                  Save & close
                </Button>
              </Group>
              <Button
                onClick={() => {
                  setOpened(false)
                  discardDraft()
                  setShowDisregardChanges(false)
                  cancelImport()
                }}
                variant='transparent'
                color='gray'
                size='sm'
              >
                Discard
              </Button>
            </Stack>
          </Stack>
        ) : showImportNotes ? (
          <Stack>
            <Stack gap={'0.25rem'}>
              <Title order={4}>Import notes</Title>
              <Text c='dimmed' size='sm'>
                Paste the notes you took while reading. They are split into one entry per issue — a
                line raising two problems becomes two entries — and each entry gets a category and
                severity wherever the note says enough to judge it. Nothing is saved until you
                request the changes.
              </Text>
            </Stack>

            <Textarea
              autosize
              minRows={8}
              maxRows={18}
              label='Your notes'
              placeholder={'p. 4 fig 3 unreadable, and Smith is not cited\nch 4 too thin\n…'}
              value={notes}
              // Locked while the split runs: the entries that come back describe the text that was
              // sent, so edits made in the meantime would silently be thrown away with it.
              disabled={importing}
              onChange={(e) => setNotes(e.target.value)}
            />

            <Group justify='flex-end'>
              <Button variant='outline' color='gray' onClick={cancelImport}>
                Cancel
              </Button>
              <Button
                leftSection={<ListBullets size={16} />}
                loading={importing}
                disabled={!notes.trim()}
                onClick={() => {
                  void onImportNotes()
                }}
              >
                Import
              </Button>
            </Group>
          </Stack>
        ) : (
          <Stack>
            {hasSavableWork && (
              <Alert color='yellow' variant='light' title='Not saved yet'>
                <Stack gap={6}>
                  <Text size='sm'>
                    These changes are a draft. Nothing is saved or sent until you click Request
                    Changes at the bottom.
                  </Text>
                  {restoredDraftAt !== undefined && (
                    <Group justify='space-between' wrap='nowrap'>
                      <Text size='sm' c='dimmed'>
                        Restored your unsaved draft from {formatDateTime(new Date(restoredDraftAt))}
                        .
                      </Text>
                      <Button
                        size='compact-sm'
                        variant='subtle'
                        color='gray'
                        onClick={discardDraft}
                      >
                        Discard draft
                      </Button>
                    </Group>
                  )}
                </Stack>
              </Alert>
            )}
            {(thesis.feedback ?? [])
              .filter((change) => change.type === type)
              .map((change) => (
                <Checkbox
                  key={change.feedbackId}
                  label={change.feedback}
                  checked={
                    editChanges.find((item) => item.feedbackId === change.feedbackId)?.completed ??
                    Boolean(change.completedAt)
                  }
                  onChange={(e) => {
                    if (e.target.checked === Boolean(change.completedAt)) {
                      setEditChanges((prev) =>
                        prev.filter((item) => item.feedbackId !== change.feedbackId),
                      )
                    } else {
                      setEditChanges((prev) => [
                        ...prev,
                        { feedbackId: change.feedbackId, completed: e.target.checked },
                      ])
                    }
                  }}
                />
              ))}

            <Divider label='New feedback entries' labelPosition='left' />

            {aiAssessment && (
              <Alert
                color='grape'
                variant='light'
                title={
                  typeof aiAssessment.score === 'number'
                    ? `AI review — Overall Score: ${aiAssessment.score}/100`
                    : 'AI review'
                }
              >
                <Stack gap={4}>
                  {aiAssessment.assessment && (
                    <Text size='sm' fw={500}>
                      {ASSESSMENT_LABEL[aiAssessment.assessment]}
                    </Text>
                  )}
                  {aiAssessment.summary && (
                    <Text size='sm' c='dimmed' style={{ whiteSpace: 'pre-line' }}>
                      {aiAssessment.summary}
                    </Text>
                  )}
                  <ResolvedFeedbackList
                    resolvedFeedbackIds={aiAssessment.resolvedFeedbackIds}
                    feedback={(thesis.feedback ?? []).filter((change) => change.type === type)}
                  />
                  <FeedbackCategoryCounts counts={categoryCounts} />
                  <Text size='xs' c='dimmed'>
                    Entries below are drafts — edit or delete them before saving.
                  </Text>
                </Stack>
              </Alert>
            )}

            <Stack gap='sm'>
              {entries.map((entry, index) => (
                <Stack
                  key={entry.key}
                  gap={6}
                  p='sm'
                  style={{ border: '1px solid var(--mantine-color-gray-3)', borderRadius: 6 }}
                >
                  <Group justify='space-between' align='center'>
                    <Group gap={6}>
                      <Text size='sm' fw={500}>
                        Entry {index + 1}
                      </Text>
                      <FollowUpBadge
                        followsUpId={entry.followsUpId}
                        deferredToSupervisor={entry.deferredToSupervisor}
                        feedback={thesis.feedback ?? []}
                      />
                      {entry.severity && (
                        <Tooltip
                          label={SEVERITY_DESCRIPTION[entry.severity]}
                          withArrow
                          openDelay={300}
                        >
                          <Badge size='sm' color={SEVERITY_COLOR[entry.severity]} variant='light'>
                            {entry.severity}
                          </Badge>
                        </Tooltip>
                      )}
                    </Group>
                    <Tooltip label='Remove entry'>
                      <ActionIcon
                        variant='subtle'
                        color='red'
                        onClick={() => removeEntry(entry.key)}
                        aria-label='Remove entry'
                      >
                        <Trash />
                      </ActionIcon>
                    </Tooltip>
                  </Group>
                  <Textarea
                    autosize
                    minRows={2}
                    maxRows={8}
                    placeholder='Describe the change you want the student to make…'
                    value={entry.feedback}
                    onChange={(e) => updateEntry(entry.key, { feedback: e.target.value })}
                  />
                  <Group align='flex-end' gap='sm' wrap='nowrap'>
                    <Select
                      style={{ flex: 1 }}
                      label='Category'
                      placeholder='Uncategorized'
                      data={FEEDBACK_CATEGORY_OPTIONS}
                      value={entry.category || null}
                      clearable
                      onChange={(value) =>
                        updateEntry(entry.key, {
                          category: (value as ThesisFeedbackCategory) || '',
                        })
                      }
                    />
                    <Select
                      style={{ flex: 1 }}
                      label='Severity'
                      placeholder='Unspecified'
                      data={FEEDBACK_SEVERITY_OPTIONS}
                      value={entry.severity || null}
                      clearable
                      onChange={(value) =>
                        updateEntry(entry.key, {
                          severity: (value as ThesisFeedbackSeverity) || '',
                        })
                      }
                    />
                    {supportsClassification && (
                      <Tooltip
                        label={
                          entry.feedback.trim()
                            ? 'Suggest category and severity with AI'
                            : 'Write the feedback first, then let the AI classify it'
                        }
                        withArrow
                      >
                        <ActionIcon
                          variant='light'
                          color='grape'
                          size={36}
                          aria-label='Suggest category and severity with AI'
                          disabled={!entry.feedback.trim()}
                          loading={classifyingKeys.has(entry.key)}
                          onClick={() => {
                            void onSuggestClassification(entry)
                          }}
                        >
                          <MagicWand size={18} />
                        </ActionIcon>
                      </Tooltip>
                    )}
                  </Group>
                </Stack>
              ))}
            </Stack>

            <Group>
              <Button
                variant='outline'
                leftSection={<Plus size={16} />}
                onClick={() => setEntries((prev) => [...prev, emptyEntry()])}
              >
                Add Entry
              </Button>
              {supportsClassification && (
                <Button
                  variant='outline'
                  color='grape'
                  leftSection={<ListBullets size={16} />}
                  onClick={() => setShowImportNotes(true)}
                >
                  Import notes
                </Button>
              )}
              {supportsClassification && (
                <Tooltip
                  label={
                    unclassifiedEntries.length > 0
                      ? 'Suggest category and severity for every entry still missing one'
                      : 'Every entry already has a category and a severity'
                  }
                  withArrow
                >
                  <Button
                    variant='outline'
                    color='grape'
                    leftSection={<MagicWand size={16} />}
                    loading={bulkClassifying}
                    disabled={unclassifiedEntries.length === 0}
                    onClick={() => {
                      void onClassifyAll()
                    }}
                  >
                    Classify all
                  </Button>
                </Tooltip>
              )}
              {supportsAi && (
                <Button
                  variant='outline'
                  color='grape'
                  leftSection={<Robot size={16} />}
                  loading={aiLoading}
                  onClick={() => {
                    void onGenerateAi()
                  }}
                >
                  Generate with AI
                </Button>
              )}
            </Group>

            {aiLoading && <AiReviewProgress steps={aiSteps} total={aiTotal} />}

            {/* Pinned to the bottom of the dialog, so a long list of imported entries does not hide
                the only button that saves them. */}
            <Box
              pos='sticky'
              bottom={0}
              py='xs'
              bg='var(--mantine-color-body)'
              style={{ zIndex: 1 }}
            >
              <Button fullWidth loading={saving} disabled={!hasSavableWork} onClick={onSave}>
                Request Changes
              </Button>
            </Box>
          </Stack>
        )}
      </Modal>
      Request Changes
    </Button>
  )
}

export default ThesisFeedbackRequestButton
