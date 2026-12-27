import type {
  ThesisFeedbackCategory,
  ThesisFeedbackSeverity,
} from '@/thesis/requests/responses/thesis'
import { ThesisFeedbackSource } from '@/thesis/requests/responses/thesis'

/** One change in the dialog that is not saved yet. */
export interface IFeedbackEntry {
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

/** An entry as the server drafts it, from an AI review or from imported notes. */
export interface IServerDraft {
  feedback: string
  category?: ThesisFeedbackCategory | null
  severity?: ThesisFeedbackSeverity | null
  followsUpId?: string | null
  deferredToSupervisor?: boolean
}

/** Saved feedback that was ticked or unticked in the dialog. */
export interface IEditChange {
  feedbackId: string
  completed: boolean
}

export const emptyEntry = (): IFeedbackEntry => ({
  key: crypto.randomUUID(),
  feedback: '',
  category: '',
  severity: '',
  source: ThesisFeedbackSource.HUMAN,
})

export const isWritten = (entry: IFeedbackEntry) => entry.feedback.trim().length > 0

/** The dialog always offers at least one entry to write into. */
export const atLeastOne = (entries: IFeedbackEntry[]) =>
  entries.length > 0 ? entries : [emptyEntry()]

/**
 * The source is the caller's to decide: a finding the AI made is AI-authored, whereas an imported
 * note is the instructor's own, the AI only split it up.
 */
export const entriesFromDrafts = (
  drafts: IServerDraft[],
  source: ThesisFeedbackSource,
  documentVersionId?: string,
): IFeedbackEntry[] =>
  drafts.map((draft) => ({
    key: crypto.randomUUID(),
    feedback: draft.feedback ?? '',
    category: draft.category ?? '',
    severity: draft.severity ?? '',
    source,
    followsUpId: draft.followsUpId ?? undefined,
    deferredToSupervisor: draft.deferredToSupervisor ?? false,
    documentVersionId,
  }))
