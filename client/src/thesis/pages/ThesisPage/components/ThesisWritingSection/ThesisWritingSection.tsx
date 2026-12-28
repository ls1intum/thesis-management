import { Message } from '@tumaet/ui-react'
import { AuthenticatedFilePreview } from '@/core/components/AuthenticatedFilePreview/AuthenticatedFilePreview'
import { useUser } from '@/core/hooks/authentication'
import { ApiError, getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { Section } from '@/core/ui/Section'
import { Stack } from '@/core/ui/Stack'
import { formatThesisFilename } from '@/core/utils/format'
import { showSimpleError, showSimpleSuccess } from '@/core/utils/notification'
import ThesisCommentsForm from '@/thesis/components/ThesisCommentsForm/ThesisCommentsForm'
import ThesisCommentsList from '@/thesis/components/ThesisCommentsList/ThesisCommentsList'
import FileHistoryTable from '@/thesis/pages/ThesisPage/components/FileHistoryTable/FileHistoryTable'
import ThesisFeedbackOverview from '@/thesis/pages/ThesisPage/components/ThesisFeedbackOverview/ThesisFeedbackOverview'
import SubmissionChecklist from '@/thesis/pages/ThesisPage/components/ThesisWritingSection/components/SubmissionChecklist/SubmissionChecklist'
import { getThesisFiles } from '@/thesis/pages/ThesisPage/components/ThesisWritingSection/thesisFiles'
import ThesisCommentsProvider from '@/thesis/providers/ThesisCommentsProvider/ThesisCommentsProvider'
import {
  useLoadedThesisContext,
  useThesisUpdateAction,
} from '@/thesis/providers/ThesisProvider/hooks'
import type { IThesis } from '@/thesis/requests/responses/thesis'
import { ThesisState } from '@/thesis/requests/responses/thesis'
import {
  canReadThesisComments,
  checkMinimumThesisState,
  getThesisSubmissionPortalUrl,
  isThesisClosed,
} from '@/thesis/utils/thesis'

/** Panel of the writing phase, up to the submission. */
const ThesisWritingSection = () => {
  const { thesis, access, updateThesis } = useLoadedThesisContext()
  const user = useUser()

  const [submitting, onFinalSubmission] = useThesisUpdateAction(async () => {
    const response = await doRequest<IThesis>(
      `/v2/theses/${thesis.thesisId}/thesis/final-submission`,
      { method: 'PUT', requiresAuth: true },
    )

    if (response.ok) {
      return response.data
    } else {
      throw new ApiError(response)
    }
  }, 'Thesis submitted successfully')

  const onUpload = async (type: string, file: File) => {
    const formData = new FormData()

    formData.append('type', type)
    formData.append('file', file)

    const response = await doRequest<IThesis>(`/v2/theses/${thesis.thesisId}/files`, {
      method: 'POST',
      requiresAuth: true,
      formData: formData,
    })

    if (response.ok) {
      showSimpleSuccess('File uploaded successfully')
      updateThesis(response.data)
    } else {
      showSimpleError(getApiResponseErrorMessage(response))
    }

    return response.ok
  }

  const onDelete = async (fileId: string) => {
    const response = await doRequest<IThesis>(`/v2/theses/${thesis.thesisId}/files/${fileId}`, {
      method: 'DELETE',
      requiresAuth: true,
    })

    if (response.ok) {
      updateThesis(response.data)
    } else {
      showSimpleError(getApiResponseErrorMessage(response))
    }
  }

  if (!checkMinimumThesisState(thesis, ThesisState.WRITING)) {
    return null
  }

  const isWriting = thesis.state === ThesisState.WRITING
  const closed = isThesisClosed(thesis)
  const canUpload = ((access.student && isWriting) || access.supervisor) && !closed

  const files = getThesisFiles(thesis)
  const thesisFile = files.find((file) => file.type === 'THESIS')?.versions.at(0)

  const reminder = (
    <Message severity='warn' role='note'>
      This is not the official submission. The thesis also has to be submitted in the{' '}
      <a href={getThesisSubmissionPortalUrl(thesis)} target='_blank' rel='noopener noreferrer'>
        university portal
      </a>
      .
    </Message>
  )

  const history = (thesis.files ?? []).flatMap((row) => {
    const file = files.find(({ type }) => type === row.type)
    const version = file?.versions.find(({ fileId }) => fileId === row.fileId)?.version

    // Files of a type that is not configured any more
    if (!file || !version) {
      return []
    }

    return {
      name: `${file.label} v${version}`,
      type: file.accept,
      url: `/v2/theses/${thesis.thesisId}/files/${row.fileId}`,
      filename: formatThesisFilename(thesis, file.label, row.filename, version),
      uploadedBy: row.uploadedBy,
      uploadedAt: row.uploadedAt,
      onDelete: access.supervisor && !closed ? () => onDelete(row.fileId) : undefined,
    }
  })

  return (
    <Stack>
      <SubmissionChecklist
        thesis={thesis}
        files={files}
        onUpload={canUpload ? onUpload : undefined}
        onSubmit={access.student && isWriting ? onFinalSubmission : undefined}
        submitting={submitting}
        reminder={reminder}
      >
        {access.student && <FileHistoryTable data={history} />}
      </SubmissionChecklist>
      {access.student && reminder}
      {thesisFile && (
        <AuthenticatedFilePreview
          url={`/v2/theses/${thesis.thesisId}/files/${thesisFile.fileId}`}
          filename={formatThesisFilename(thesis, 'Thesis', thesisFile.filename, 0)}
          type='pdf'
        >
          {(document, actions) => (
            <Section title={`Thesis, version ${thesisFile.version}`} actions={actions}>
              {document}
            </Section>
          )}
        </AuthenticatedFilePreview>
      )}
      <ThesisFeedbackOverview type='THESIS' allowEdit={isWriting} />
      {(access.student || canReadThesisComments(thesis, user)) && (
        <Section
          title='Comments'
          description={access.supervisor ? 'Visible to students.' : undefined}
        >
          <Stack>
            <ThesisCommentsProvider limit={10} thesis={thesis} commentType='THESIS'>
              <ThesisCommentsList />
              {access.student && <ThesisCommentsForm />}
            </ThesisCommentsProvider>
          </Stack>
        </Section>
      )}
    </Stack>
  )
}

export default ThesisWritingSection
