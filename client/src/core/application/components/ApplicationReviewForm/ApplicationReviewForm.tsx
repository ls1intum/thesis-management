import type { IApplication } from '@/core/application/requests/responses/application'
import { ApplicationState } from '@/core/application/requests/responses/application'
import { useApplicationsContextUpdater } from '@/core/application/providers/ApplicationsProvider/hooks'
import { isNotEmpty, useForm } from '@mantine/form'
import { GLOBAL_CONFIG } from '@/core/config/global'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useDebouncedValue } from '@mantine/hooks'
import { doRequest } from '@/core/requests/request'
import {
  Button,
  Checkbox,
  Divider,
  Group,
  Select,
  Space,
  Stack,
  Text,
  Textarea,
  TextInput,
  Tooltip,
} from '@mantine/core'
import { UserMultiSelect } from '@/core/user/components/UserMultiSelect/UserMultiSelect'
import { isNotEmptyUserList } from '@/core/utils/validation'
import { showSimpleError, showSimpleSuccess } from '@/core/utils/notification'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import ApplicationRejectButton from '@/core/application/components/ApplicationRejectButton/ApplicationRejectButton'
import { useLoggedInUser } from '@/core/hooks/authentication'
import AvatarUser from '@/core/components/AvatarUser/AvatarUser'
import { formatDateTime, formatThesisType, getDefaultLanguage } from '@/core/utils/format'
import LanguageSelect from '@/core/components/LanguageSelect/LanguageSelect'
import type { IInterviewProcess } from '@/interview/requests/responses/interview'
import { showNotification } from '@mantine/notifications'
import { moveApplicationCount } from '@/core/application/components/StudentApplicationCountBadge/studentApplicationCounts'

interface IApplicationReviewFormProps {
  application: IApplication
  onUpdate?: (application: IApplication) => unknown
  includeCommentSection?: boolean
  acceptOnly?: boolean
  onAcceptSuccessfull?: () => void
}

interface IApplicationReviewForm {
  applicationId: string | null
  title: string
  type: string | null
  language: string | null
  comment: string
  supervisorIds: string[]
  examinerIds: string[]
  notifyUser: boolean
  closeTopic: boolean
}

const ApplicationReviewForm = (props: IApplicationReviewFormProps) => {
  const {
    application,
    onUpdate,
    includeCommentSection = true,
    acceptOnly = false,
    onAcceptSuccessfull,
  } = props

  const user = useLoggedInUser()
  const updateApplicationContext = useApplicationsContextUpdater()

  const form = useForm<IApplicationReviewForm>({
    mode: 'controlled',
    initialValues: {
      applicationId: null,
      title: '',
      type: null,
      language: getDefaultLanguage(),
      comment: '',
      supervisorIds: [],
      examinerIds: [],
      notifyUser: true,
      closeTopic: false,
    },
    validateInputOnBlur: true,
    validate: {
      title: isNotEmpty('Thesis title must not be empty'),
      type: isNotEmpty('Thesis type must not be empty'),
      supervisorIds: isNotEmptyUserList('supervisor'),
      examinerIds: isNotEmptyUserList('examiner'),
      language: isNotEmpty('Thesis language must not be empty'),
    },
  })

  // Refs so the application-switch cleanup can read the latest typed comment
  // and the saved baseline without retriggering the effect. Assigned during
  // render (not in a passive useEffect) so the values are guaranteed fresh
  // before the useLayoutEffect cleanup below reads them — a passive useEffect
  // can run *after* a sibling useLayoutEffect cleanup, which would let the
  // cleanup see a stale comment and persist an older value than the user typed.
  const commentRef = useRef(form.values.comment)
  const savedCommentRef = useRef(application?.comment ?? '')
  commentRef.current = form.values.comment
  savedCommentRef.current = application?.comment ?? ''

  useLayoutEffect(() => {
    if (application) {
      form.setInitialValues({
        applicationId: application.applicationId,
        title: application.topic?.title ?? application.thesisTitle ?? '',
        comment: application.comment || '',
        // Without a requested type, suggest the one that matches the student's current degree
        type:
          application.thesisType ??
          (GLOBAL_CONFIG.thesis_types[application.user.studyDegree ?? '']
            ? application.user.studyDegree
            : null),
        language: getDefaultLanguage(),
        supervisorIds: (application.topic?.supervisors ?? []).map(
          (supervisor) => supervisor.userId,
        ),
        examinerIds:
          (application.topic?.examiners ?? []).length > 0
            ? (application.topic?.examiners ?? []).map((examiner) => examiner.userId)
            : [application.researchGroup?.head?.userId].filter(Boolean),
        notifyUser: true,
        closeTopic: false,
      })
    }

    form.reset()

    // When the application changes (or the component unmounts), flush any
    // pending comment edits for the application we are leaving — otherwise a
    // fast switch before the debounce fires would silently drop the text.
    const leavingApplicationId = application?.applicationId
    const leavingBaseline = application?.comment ?? ''
    return () => {
      if (!leavingApplicationId) return
      const pendingComment = commentRef.current
      if (pendingComment === leavingBaseline) return
      if (pendingComment === savedCommentRef.current) return
      doRequest<IApplication>(
        `/v2/applications/${leavingApplicationId}/comment`,
        {
          method: 'PUT',
          requiresAuth: true,
          data: { comment: pendingComment },
        },
        (res) => {
          if (!res.ok) {
            showSimpleError(getApiResponseErrorMessage(res))
          }
        },
      )
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentionally re-initialize form only when switching applications
  }, [application?.applicationId])

  const [loading, setLoading] = useState(false)

  const [debouncedComment] = useDebouncedValue(form.values.comment, 500)

  useEffect(() => {
    if (form.values.applicationId !== application.applicationId) {
      return
    }

    if (application && debouncedComment !== application.comment) {
      doRequest<IApplication>(
        `/v2/applications/${application.applicationId}/comment`,
        {
          method: 'PUT',
          requiresAuth: true,
          data: {
            comment: debouncedComment,
          },
        },
        (res) => {
          if (res.ok) {
            application.comment = res.data.comment

            onUpdate?.(res.data)
          } else {
            showSimpleError(getApiResponseErrorMessage(res))
          }
        },
      )
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- debounced comment auto-save; form and onUpdate are stable for the lifetime of this application
  }, [debouncedComment, application?.applicationId])

  const onAccept = async (values: IApplicationReviewForm) => {
    setLoading(true)

    try {
      const response = await doRequest<IApplication[]>(
        `/v2/applications/${application.applicationId}/accept`,
        {
          method: 'PUT',
          requiresAuth: true,
          data: {
            thesisTitle: values.title,
            thesisType: values.type,
            language: values.language,
            supervisorIds: values.supervisorIds,
            examinerIds: values.examinerIds,
            notifyUser: values.notifyUser,
            closeTopic: values.closeTopic,
          },
        },
      )

      if (response.ok) {
        showSimpleSuccess('Application accepted successfully')

        for (const item of response.data) {
          updateApplicationContext(item)
        }

        const currentApplication = response.data.find(
          (item) => item.applicationId === application.applicationId,
        )

        if (currentApplication) {
          onUpdate?.(currentApplication)
        }
        onAcceptSuccessfull?.()
      } else {
        showSimpleError(getApiResponseErrorMessage(response))
      }
    } finally {
      setLoading(false)
    }
  }

  const onReviewReasonChange = async (reason: string) => {
    setLoading(true)

    try {
      const response = await doRequest<IApplication>(
        `/v2/applications/${application.applicationId}/review`,
        {
          method: 'PUT',
          requiresAuth: true,
          data: {
            reason,
          },
        },
      )

      if (response.ok) {
        showSimpleSuccess('Application review reason updated successfully')

        updateApplicationContext(response.data)
        onUpdate?.(response.data)
      } else {
        showSimpleError(getApiResponseErrorMessage(response))
      }
    } finally {
      setLoading(false)
    }
  }

  const createOrUpdateInterviewProcess = () => {
    if (!application.topic) return

    doRequest<IInterviewProcess>(
      '/v2/interview-process',
      {
        method: 'POST',
        requiresAuth: true,
        data: {
          topicId: application.topic.topicId,
          intervieweeApplicationIds: [application.applicationId],
        },
      },
      (res) => {
        if (res.ok) {
          showNotification({
            title: 'Success',
            message: 'Interviewee added to interview process successfully.',
            color: 'green',
          })
          const updatedApplication = {
            ...props.application,
            state: ApplicationState.INTERVIEWING,
            studentApplicationCounts: moveApplicationCount(
              props.application.studentApplicationCounts,
              props.application.state,
              ApplicationState.INTERVIEWING,
            ),
          }

          updateApplicationContext(updatedApplication)
          onUpdate?.(updatedApplication)
        } else {
          showSimpleError(getApiResponseErrorMessage(res))
        }
      },
    )
  }

  const reviewers = application.reviewers ?? []

  if (!reviewers.some((row) => row.user.userId === user.userId)) {
    reviewers.unshift({
      user: user,
      reason: 'NOT_REVIEWED',
      reviewedAt: '',
    })
  }

  return (
    <form>
      {includeCommentSection && (
        <Stack gap='sm'>
          {reviewers.map((reviewer) => (
            <Group key={reviewer.user.userId} grow wrap='nowrap'>
              <AvatarUser user={reviewer.user} />
              <Select
                value={reviewer.reason}
                data={[
                  { value: 'NOT_REVIEWED', label: 'Not reviewed' },
                  { value: 'INTERESTED', label: 'Interested' },
                  { value: 'NOT_INTERESTED', label: 'Not interested' },
                ]}
                onChange={(reason) => {
                  if (reason) void onReviewReasonChange(reason)
                }}
                disabled={
                  reviewer.user.userId !== user.userId || application.state !== 'NOT_ASSESSED'
                }
              />
              <Text truncate>{reviewer.reviewedAt && formatDateTime(reviewer.reviewedAt)}</Text>
            </Group>
          ))}
          <Stack gap='0'>
            <Textarea
              label='Comment'
              placeholder='Add a comment'
              autosize={true}
              minRows={5}
              {...form.getInputProps('comment')}
            />
            <Text ta='right' fz='xs'>
              {form.values.comment !== application.comment ? 'Saving...' : 'Saved!'}
            </Text>
          </Stack>

          <Tooltip
            label='Interview Process not available for suggested topics'
            disabled={application.topic !== null}
          >
            <Button
              onClick={() => {
                createOrUpdateInterviewProcess()
              }}
              variant='outline'
              color='primary'
              mb={'sm'}
              disabled={
                application.state !== ApplicationState.NOT_ASSESSED || application.topic === null
              }
            >
              Add to Interview Process
            </Button>
          </Tooltip>
        </Stack>
      )}

      {(application?.state === ApplicationState.NOT_ASSESSED ||
        application?.state === ApplicationState.INTERVIEWING) && (
        <Stack gap='sm'>
          {includeCommentSection && (
            <>
              <Space />
              <Divider />
            </>
          )}
          <TextInput
            type='text'
            required={true}
            placeholder='Thesis Title'
            label='Thesis Title'
            {...form.getInputProps('title')}
          />

          <Select
            label='Thesis Type'
            required={true}
            data={Object.keys(GLOBAL_CONFIG.thesis_types).map((key) => ({
              value: key,
              label: formatThesisType(key),
            }))}
            {...form.getInputProps('type')}
          />

          <LanguageSelect
            label='Thesis Language'
            required={true}
            {...form.getInputProps('language')}
          />

          <UserMultiSelect
            label='Examiner'
            required={true}
            groups={['supervisor']}
            maxValues={1}
            initialUsers={application.topic?.examiners ?? []}
            {...form.getInputProps('examinerIds')}
          />
          <UserMultiSelect
            label='Supervisor(s)'
            required={true}
            groups={['advisor', 'supervisor']}
            initialUsers={application.topic?.supervisors ?? []}
            {...form.getInputProps('supervisorIds')}
          />

          <Checkbox
            label='Notify Student'
            {...form.getInputProps('notifyUser', { type: 'checkbox' })}
          />

          {application.topic && (
            <Checkbox
              label='Close Topic (This will reject all applications for this topic and existing interview processes will be completed)'
              {...form.getInputProps('closeTopic', { type: 'checkbox' })}
            />
          )}

          <Group grow>
            {!acceptOnly && (
              <ApplicationRejectButton
                key={application.applicationId}
                application={application}
                onUpdate={(newApplication) => {
                  onUpdate?.(newApplication)
                }}
              />
            )}
            <Button
              onClick={() => {
                void onAccept(form.getValues())
              }}
              variant='outline'
              color='green'
              loading={loading}
              disabled={!form.isValid()}
            >
              Accept
            </Button>
          </Group>
        </Stack>
      )}
    </form>
  )
}

export default ApplicationReviewForm
