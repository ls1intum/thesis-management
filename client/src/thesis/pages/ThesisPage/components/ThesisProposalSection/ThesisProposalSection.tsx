import { EmptyState } from '@tumaet/ui-react'
import { AuthenticatedFilePreview } from '@/core/components/AuthenticatedFilePreview/AuthenticatedFilePreview'
import ConfirmationButton from '@/core/components/ConfirmationButton/ConfirmationButton'
import { UploadFileButton } from '@/core/components/UploadFileButton/UploadFileButton'
import { ApiError, getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { Section } from '@/core/ui/Section'
import { Stack } from '@/core/ui/Stack'
import { formatThesisFilename } from '@/core/utils/format'
import { showSimpleError, showSimpleSuccess } from '@/core/utils/notification'
import FileHistoryTable from '@/thesis/pages/ThesisPage/components/FileHistoryTable/FileHistoryTable'
import ThesisFeedbackOverview from '@/thesis/pages/ThesisPage/components/ThesisFeedbackOverview/ThesisFeedbackOverview'
import {
  useLoadedThesisContext,
  useThesisUpdateAction,
} from '@/thesis/providers/ThesisProvider/hooks'
import type { IThesis } from '@/thesis/requests/responses/thesis'
import { ThesisState } from '@/thesis/requests/responses/thesis'
import { checkMinimumThesisState, isThesisClosed } from '@/thesis/utils/thesis'

const MAX_FILE_SIZE = 25 * 1024 * 1024

/** Panel of the proposal phase. */
const ThesisProposalSection = () => {
  const { thesis, access, updateThesis } = useLoadedThesisContext()

  const [accepting, onAccept] = useThesisUpdateAction(async () => {
    const response = await doRequest<IThesis>(`/v2/theses/${thesis.thesisId}/proposal/accept`, {
      method: 'PUT',
      requiresAuth: true,
    })

    if (response.ok) {
      return response.data
    } else {
      throw new ApiError(response)
    }
  }, 'Proposal accepted successfully')

  const onUpload = async (file: File) => {
    const formData = new FormData()

    formData.append('proposal', file)

    const response = await doRequest<IThesis>(`/v2/theses/${thesis.thesisId}/proposal`, {
      method: 'POST',
      requiresAuth: true,
      formData: formData,
    })

    if (response.ok) {
      showSimpleSuccess('Proposal uploaded successfully')

      updateThesis(response.data)
    } else {
      showSimpleError(getApiResponseErrorMessage(response))
    }

    return response.ok
  }

  const onDelete = async (proposalId: string) => {
    const response = await doRequest<IThesis>(
      `/v2/theses/${thesis.thesisId}/proposal/${proposalId}`,
      { method: 'DELETE', requiresAuth: true },
    )

    if (response.ok) {
      updateThesis(response.data)
    } else {
      showSimpleError(getApiResponseErrorMessage(response))
    }
  }

  const isProposalPhase = thesis.state === ThesisState.PROPOSAL
  const closed = isThesisClosed(thesis)
  const canUpload = ((access.student && isProposalPhase) || access.supervisor) && !closed

  // The newest one comes first
  const versions = (thesis.proposals ?? []).map((proposal, index, { length }) => ({
    ...proposal,
    version: length - index,
    url: `/v2/theses/${thesis.thesisId}/proposal/${proposal.proposalId}`,
    downloadName: formatThesisFilename(thesis, 'Proposal', proposal.filename, length - index),
  }))
  const proposal = versions.at(0)

  if (!checkMinimumThesisState(thesis, ThesisState.PROPOSAL)) {
    return null
  }

  // Hide the section entirely when the thesis has moved past the proposal phase
  // but no proposal was ever uploaded (i.e. the thesis skipped this step).
  if (!isProposalPhase && !proposal) {
    return null
  }

  return (
    <Stack>
      {proposal ? (
        <AuthenticatedFilePreview url={proposal.url} filename={proposal.downloadName} type='pdf'>
          {(document, documentActions) => (
            <Section
              title={`Proposal, version ${proposal.version}`}
              actions={
                <>
                  {canUpload && (
                    <UploadFileButton
                      variant='outlined'
                      severity='secondary'
                      onUpload={onUpload}
                      maxSize={MAX_FILE_SIZE}
                      accept='pdf'
                    >
                      Upload new version
                    </UploadFileButton>
                  )}
                  {access.supervisor && isProposalPhase && (
                    <ConfirmationButton
                      confirmationTitle='Accept proposal?'
                      confirmationText='The student is informed and can start writing.'
                      severity='success'
                      loading={accepting}
                      onClick={onAccept}
                    >
                      Accept proposal
                    </ConfirmationButton>
                  )}
                  {documentActions}
                </>
              }
            >
              {document}
            </Section>
          )}
        </AuthenticatedFilePreview>
      ) : (
        <Section title='Proposal'>
          <EmptyState
            headingLevel={3}
            title='No proposal uploaded yet'
            description={
              access.supervisor
                ? 'You can accept the proposal once it is uploaded.'
                : access.student
                  ? 'Your supervisor reads the proposal, requests changes or accepts it. Then you can start writing.'
                  : undefined
            }
            actions={
              canUpload && (
                <UploadFileButton onUpload={onUpload} maxSize={MAX_FILE_SIZE} accept='pdf'>
                  Upload proposal
                </UploadFileButton>
              )
            }
          />
        </Section>
      )}
      <ThesisFeedbackOverview type='PROPOSAL' allowEdit={isProposalPhase} />
      {access.student && proposal && (
        <Section flush>
          <FileHistoryTable
            data={versions.map((row) => ({
              name: `Proposal v${row.version}`,
              type: 'pdf',
              url: row.url,
              filename: row.downloadName,
              uploadedBy: row.createdBy,
              uploadedAt: row.createdAt,
              onDelete: access.supervisor && !closed ? () => onDelete(row.proposalId) : undefined,
            }))}
          />
        </Section>
      )}
    </Stack>
  )
}

export default ThesisProposalSection
