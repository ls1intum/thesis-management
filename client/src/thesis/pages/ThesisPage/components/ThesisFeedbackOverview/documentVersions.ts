import type { IThesis } from '@/thesis/requests/responses/thesis'
import type { FeedbackType } from '@/thesis/utils/feedbackLabels'

/** Ids of all versions of the document that feedback of this type is about, the newest first. */
export const getDocumentVersions = (
  thesis: Pick<IThesis, 'proposals' | 'files'>,
  type: FeedbackType,
) =>
  type === 'PROPOSAL'
    ? (thesis.proposals ?? []).map((proposal) => proposal.proposalId)
    : (thesis.files ?? []).filter((file) => file.type === 'THESIS').map((file) => file.fileId)

/** "v2" for the second version. `undefined` if it does not exist (any more). */
export const getVersionLabel = (versions: string[], id: string | null | undefined) => {
  const index = id ? versions.indexOf(id) : -1
  return index < 0 ? undefined : `v${versions.length - index}`
}
