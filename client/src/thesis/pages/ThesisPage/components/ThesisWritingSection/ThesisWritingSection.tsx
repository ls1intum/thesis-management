import type { IThesis } from '@/thesis/requests/responses/thesis'
import { ThesisState } from '@/thesis/requests/responses/thesis'
import { Accordion, Center, Grid, Group, Stack, Text, Table, Alert } from '@mantine/core'
import { Message } from '@tumaet/ui-react'
import ConfirmationButton from '@/core/components/ConfirmationButton/ConfirmationButton'
import { doRequest } from '@/core/requests/request'
import {
  checkMinimumThesisState,
  getThesisSubmissionPortalUrl,
  isThesisClosed,
} from '@/thesis/utils/thesis'
import {
  useLoadedThesisContext,
  useThesisUpdateAction,
} from '@/thesis/providers/ThesisProvider/hooks'
import { showSimpleError, showSimpleSuccess } from '@/core/utils/notification'
import ThesisCommentsForm from '@/thesis/components/ThesisCommentsForm/ThesisCommentsForm'
import ThesisCommentsProvider from '@/thesis/providers/ThesisCommentsProvider/ThesisCommentsProvider'
import ThesisCommentsList from '@/thesis/components/ThesisCommentsList/ThesisCommentsList'
import { ApiError, getApiResponseErrorMessage } from '@/core/requests/handler'
import { formatDateTime, formatThesisFilename } from '@/core/utils/format'
import { GLOBAL_CONFIG } from '@/core/config/global'
import { UploadFileButton } from '@/core/components/UploadFileButton/UploadFileButton'
import { AuthenticatedFilePreview } from '@/core/components/AuthenticatedFilePreview/AuthenticatedFilePreview'
import { AuthenticatedFileDownloadButton } from '@/core/components/AuthenticatedFileDownloadButton/AuthenticatedFileDownloadButton'
import { AuthenticatedFilePreviewButton } from '@/core/components/AuthenticatedFilePreviewButton/AuthenticatedFilePreviewButton'
import { DownloadSimple, Eye, UploadSimple, WarningCircle } from '@phosphor-icons/react'
import FileHistoryTable from '@/thesis/pages/ThesisPage/components/FileHistoryTable/FileHistoryTable'
import ThesisFeedbackOverview from '@/thesis/pages/ThesisPage/components/ThesisFeedbackOverview/ThesisFeedbackOverview'
import ThesisFeedbackRequestButton from '@/thesis/pages/ThesisPage/components/ThesisFeedbackRequestButton/ThesisFeedbackRequestButton'
import ThesisAIFeedbackButton from '@/thesis/pages/ThesisPage/components/ThesisAIFeedbackButton/ThesisAIFeedbackButton'

const ThesisWritingSection = () => {
  const { thesis, access, updateThesis } = useLoadedThesisContext()

  const [submitting, onFinalSubmission] = useThesisUpdateAction(async () => {
    const response = await doRequest<IThesis>(
      `/v2/theses/${thesis.thesisId}/thesis/final-submission`,
      {
        method: 'PUT',
        requiresAuth: true,
      },
    )

    if (response.ok) {
      return response.data
    } else {
      throw new ApiError(response)
    }
  }, 'Thesis submitted successfully')

  const onFileUpload = async (type: string, file: File) => {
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
      if (access.student && thesis.state === ThesisState.SUBMITTED) {
        // It is not possible to return this message in the endpoint, the client already catches that the student is not permitted to submit and returns a 403
        showSimpleError(
          'Cannot upload files after final submission. Please contact your supervisor.',
        )
      } else {
        showSimpleError(getApiResponseErrorMessage(response))
      }
    }

    return response.ok
  }

  if (!checkMinimumThesisState(thesis, ThesisState.WRITING)) {
    return <></>
  }

  const adjustedThesisFiles: typeof GLOBAL_CONFIG.thesis_files = {
    ...GLOBAL_CONFIG.thesis_files,
    THESIS: {
      label: 'Thesis',
      description: 'Thesis (PDF)',
      accept: 'pdf',
      required: true,
    },
  }

  const thesisFiles = thesis.files ?? []
  const thesisFile = thesisFiles.find((file) => file.type === 'THESIS')
  const customFiles = Object.fromEntries(
    Object.keys(GLOBAL_CONFIG.thesis_files).map((type) => [
      type,
      thesisFiles.find((file) => file.type === type),
    ]),
  )
  const requiredFilesUploaded =
    Boolean(thesisFile) &&
    !Object.entries(GLOBAL_CONFIG.thesis_files)
      .filter(([, value]) => value.required)
      .some(([key]) => !customFiles[key])

  const thesisSubmissionReminder = (
    <>
      This is not the official submission website. Please also make sure to submit your thesis{' '}
      <a href={getThesisSubmissionPortalUrl(thesis)} target='_blank' rel='noopener noreferrer'>
        here
      </a>
      .
    </>
  )

  return (
    <Accordion variant='separated' defaultValue='open'>
      <Accordion.Item value='open'>
        <Accordion.Control>Thesis</Accordion.Control>
        <Accordion.Panel>
          <Accordion variant='separated' defaultValue='thesis'>
            <Accordion.Item value='thesis'>
              <Accordion.Control>Files</Accordion.Control>
              <Accordion.Panel>
                <Stack>
                  <Grid>
                    <Grid.Col span={{ xl: 6 }}>
                      <Stack>
                        {thesisFile ? (
                          <AuthenticatedFilePreview
                            key={thesisFile.filename}
                            url={`/v2/theses/${thesis.thesisId}/files/${thesisFile.fileId}`}
                            filename={formatThesisFilename(
                              thesis,
                              'Thesis',
                              thesisFile.filename,
                              0,
                            )}
                            type='pdf'
                            actionButton={
                              ((access.student && thesis.state === ThesisState.WRITING) ||
                                access.supervisor) &&
                              !isThesisClosed(thesis) ? (
                                <UploadFileButton
                                  maxSize={25 * 1024 * 1024}
                                  accept='pdf'
                                  onUpload={(file) => onFileUpload('THESIS', file)}
                                >
                                  Upload thesis
                                </UploadFileButton>
                              ) : undefined
                            }
                          />
                        ) : (
                          <Stack>
                            <Text ta='center'>No thesis uploaded yet</Text>
                            <Center>
                              <UploadFileButton
                                maxSize={25 * 1024 * 1024}
                                accept='pdf'
                                onUpload={(file) => onFileUpload('THESIS', file)}
                              >
                                Upload thesis
                              </UploadFileButton>
                            </Center>
                          </Stack>
                        )}
                      </Stack>
                    </Grid.Col>
                    <Grid.Col span={{ xl: 6 }}>
                      <Table>
                        <Table.Thead>
                          <Table.Tr>
                            <Table.Th>File</Table.Th>
                            <Table.Th>Uploaded At</Table.Th>
                            <Table.Th ta='center'>Actions</Table.Th>
                          </Table.Tr>
                        </Table.Thead>
                        <Table.Tbody>
                          {Object.entries(GLOBAL_CONFIG.thesis_files).map(([key, value]) => (
                            <Table.Tr key={key}>
                              <Table.Td>
                                <Text>
                                  {value.description}
                                  {value.required && (
                                    <Text component='span' c='red'>
                                      &nbsp;*
                                    </Text>
                                  )}
                                </Text>
                              </Table.Td>
                              <Table.Td>
                                <Text>{formatDateTime(customFiles[key]?.uploadedAt)}</Text>
                              </Table.Td>
                              <Table.Td>
                                <Center>
                                  <Group gap='xs'>
                                    {customFiles[key] && (
                                      <AuthenticatedFilePreviewButton
                                        url={`/v2/theses/${thesis.thesisId}/files/${customFiles[key].fileId}`}
                                        filename={formatThesisFilename(
                                          thesis,
                                          value.label,
                                          customFiles[key].filename,
                                          0,
                                        )}
                                        type={value.accept}
                                        severity='secondary'
                                        variant='text'
                                        size='small'
                                        icon={<Eye />}
                                        aria-label={`Show ${value.label}`}
                                      />
                                    )}
                                    {customFiles[key] && (
                                      <AuthenticatedFileDownloadButton
                                        url={`/v2/theses/${thesis.thesisId}/files/${customFiles[key].fileId}`}
                                        filename={formatThesisFilename(
                                          thesis,
                                          value.label,
                                          customFiles[key].filename,
                                          0,
                                        )}
                                        severity='secondary'
                                        variant='text'
                                        size='small'
                                        icon={<DownloadSimple />}
                                        aria-label={`Download ${value.label}`}
                                      />
                                    )}
                                    {((access.student && thesis.state === ThesisState.WRITING) ||
                                      access.supervisor) &&
                                      !isThesisClosed(thesis) && (
                                        <UploadFileButton
                                          onUpload={(file) => onFileUpload(key, file)}
                                          maxSize={25 * 1024 * 1024}
                                          accept={value.accept}
                                          severity='secondary'
                                          variant='text'
                                          size='small'
                                          icon={<UploadSimple />}
                                          aria-label={`Upload ${value.label}`}
                                        />
                                      )}
                                  </Group>
                                </Center>
                              </Table.Td>
                            </Table.Tr>
                          ))}
                        </Table.Tbody>
                      </Table>
                    </Grid.Col>
                  </Grid>
                  {access.student && (
                    <FileHistoryTable
                      data={thesisFiles
                        .filter((file) => adjustedThesisFiles[file.type])
                        .map((file, index) => ({
                          name:
                            adjustedThesisFiles[file.type].label +
                            ' v' +
                            thesisFiles.filter((a, b) => b >= index && a.type === file.type).length,
                          url: `/v2/theses/${thesis.thesisId}/files/${file.fileId}`,
                          filename: formatThesisFilename(
                            thesis,
                            adjustedThesisFiles[file.type].label,
                            file.filename,
                            thesisFiles.filter((a, b) => b >= index && a.type === file.type).length,
                          ),
                          type: adjustedThesisFiles[file.type].accept,
                          uploadedBy: file.uploadedBy,
                          uploadedAt: file.uploadedAt,
                          onDelete:
                            access.supervisor && !isThesisClosed(thesis)
                              ? async () => {
                                  const response = await doRequest<IThesis>(
                                    `/v2/theses/${thesis.thesisId}/files/${file.fileId}`,
                                    {
                                      method: 'DELETE',
                                      requiresAuth: true,
                                    },
                                  )

                                  if (response.ok) {
                                    updateThesis(response.data)
                                  } else {
                                    showSimpleError(getApiResponseErrorMessage(response))
                                  }
                                }
                              : undefined,
                        }))}
                    />
                  )}
                </Stack>
              </Accordion.Panel>
            </Accordion.Item>
            <Accordion.Item value='comments'>
              <Accordion.Control>Comments</Accordion.Control>
              <Accordion.Panel>
                <Stack>
                  <ThesisCommentsProvider limit={10} thesis={thesis} commentType='THESIS'>
                    <ThesisCommentsList />
                    {access.student && <ThesisCommentsForm />}
                  </ThesisCommentsProvider>
                </Stack>
              </Accordion.Panel>
            </Accordion.Item>
          </Accordion>

          {access.student && (
            <Alert
              variant='light'
              color='orange'
              title='Important'
              icon={<WarningCircle size={16} />}
              mt='md'
            >
              {thesisSubmissionReminder}
            </Alert>
          )}

          <Stack mt='md'>
            <ThesisFeedbackOverview
              type='THESIS'
              allowEdit={thesis.state === ThesisState.WRITING}
            />
            <Group ml='auto'>
              {thesisFile && access.student && thesis.state === ThesisState.WRITING && (
                <ThesisAIFeedbackButton type='THESIS' />
              )}
              {thesisFile && access.supervisor && thesis.state === ThesisState.WRITING && (
                <ThesisFeedbackRequestButton type='THESIS' />
              )}
            </Group>
            {access.student && thesis.state === ThesisState.WRITING && (
              <Group ml='auto'>
                <ConfirmationButton
                  confirmationTitle='Submit thesis?'
                  confirmationText='You cannot change your files after the submission.'
                  confirmationAdditionalInformation={
                    <Message severity='warn'>{thesisSubmissionReminder}</Message>
                  }
                  confirmLabel='Submit thesis'
                  onClick={onFinalSubmission}
                  disabled={!requiredFilesUploaded}
                  loading={submitting}
                >
                  Mark submission as final
                </ConfirmationButton>
              </Group>
            )}
          </Stack>
        </Accordion.Panel>
      </Accordion.Item>
    </Accordion>
  )
}

export default ThesisWritingSection
