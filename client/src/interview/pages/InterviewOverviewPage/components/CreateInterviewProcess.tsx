import { useEffect, useState } from 'react'
import { Button, Message } from '@tumaet/ui-react'
import { useForm } from '@/core/hooks/form'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import type { PaginationResponse } from '@/core/requests/responses/pagination'
import { Loading } from '@/core/ui/Loading'
import { LoadingFailed } from '@/core/ui/LoadingFailed'
import { Modal, ModalBody } from '@/core/ui/Modal'
import { SearchSelectField } from '@/core/ui/SearchSelectField'
import { showSimpleError, showSimpleSuccess } from '@/core/utils/notification'
import type {
  IApplicationInterviewProcess,
  IInterviewProcess,
  ITopicInterviewProcess,
} from '@/interview/requests/responses/interview'
import classes from './CreateInterviewProcess.module.css'
import SelectApplicantsList from './SelectApplicantsList'

interface ICreateInterviewProcessProps {
  opened: boolean
  onClose: () => void
  onCreated: () => void
}

/** Starts the interviews for a topic, with some of its applicants if they are known already. */
export const CreateInterviewProcess = (props: ICreateInterviewProcessProps) => {
  const { opened, onClose, onCreated } = props

  return (
    <Modal
      title='Create interview process'
      size='medium'
      opened={opened}
      onClose={onClose}
      closeOnOutsideClick={false}
    >
      <CreateForm onClose={onClose} onCreated={onCreated} />
    </Modal>
  )
}

const CreateForm = ({ onClose, onCreated }: Omit<ICreateInterviewProcessProps, 'opened'>) => {
  const { topics, failed, retry } = useInterviewTopics()

  const form = useForm({
    initialValues: { topicId: null as string | null, applicationIds: [] as string[] },
    validate: ({ topicId }) => ({ topicId: topicId ? undefined : 'Choose a topic.' }),
  })
  const { topicId, applicationIds } = form.values

  const create = async () => {
    const response = await doRequest<IInterviewProcess>('/v2/interview-process', {
      method: 'POST',
      requiresAuth: true,
      data: { topicId, intervieweeApplicationIds: applicationIds },
    })

    if (response.ok) {
      showSimpleSuccess('Interview process created successfully.')
      onCreated()
      onClose()
    } else {
      showSimpleError(getApiResponseErrorMessage(response))
    }
  }

  const available = topics?.filter((topic) => !topic.interviewProcessExists) ?? []

  return (
    <ModalBody
      onSubmit={form.onSubmit(create)}
      actions={
        <>
          <Button severity='secondary' variant='outlined' onClick={onClose}>
            Cancel
          </Button>
          <Button type='submit' disabled={failed} loading={form.submitting}>
            Create interview process
          </Button>
        </>
      }
    >
      {topics && available.length === 0 && (
        <Message severity='info'>
          There is no open topic without an interview process. Create a topic first, or open an
          existing process to add interviewees.
        </Message>
      )}
      {failed ? (
        <LoadingFailed title='The topics could not be loaded' headingLevel={3} onRetry={retry} />
      ) : (
        <SearchSelectField
          label='Topic'
          hint={
            topics && available.length < topics.length
              ? 'Topics that already have an interview process are not listed. Open the process to add interviewees.'
              : undefined
          }
          required
          placeholder={topics ? 'Search by title' : 'Loading topics'}
          options={available.map((topic) => ({ value: topic.topicId, label: topic.topicTitle }))}
          {...form.field('topicId')}
          onChange={(next) => form.setValues({ topicId: next, applicationIds: [] })}
        />
      )}
      {topicId && (
        <ApplicantsChoice
          key={topicId}
          topicId={topicId}
          chosen={applicationIds}
          onChange={(next) => form.setValue('applicationIds', next)}
        />
      )}
    </ModalBody>
  )
}

const useInterviewTopics = () => {
  const [topics, setTopics] = useState<ITopicInterviewProcess[]>()
  const [failed, setFailed] = useState(false)
  const [attempts, setAttempts] = useState(0)

  useEffect(() => {
    setFailed(false)

    return doRequest<PaginationResponse<ITopicInterviewProcess>>(
      '/v2/topics/interview-topics',
      { method: 'GET', requiresAuth: true, params: { limit: -1 } },
      (response) => {
        if (response.ok) {
          setTopics(response.data.content ?? [])
        } else {
          setFailed(true)
          showSimpleError(getApiResponseErrorMessage(response))
        }
      },
    )
  }, [attempts])

  return { topics, failed, retry: () => setAttempts((count) => count + 1) }
}

interface IApplicantsChoiceProps {
  topicId: string
  /** Ids of the applications. */
  chosen: string[]
  onChange: (chosen: string[]) => void
}

const ApplicantsChoice = ({ topicId, chosen, onChange }: IApplicantsChoiceProps) => {
  const [applicants, setApplicants] = useState<IApplicationInterviewProcess[] | 'failed'>()
  const [attempts, setAttempts] = useState(0)

  useEffect(
    () =>
      doRequest<PaginationResponse<IApplicationInterviewProcess>>(
        '/v2/applications/interview-applications',
        { method: 'GET', requiresAuth: true, params: { topicId, limit: -1 } },
        (response) => {
          setApplicants(response.ok ? (response.data.content ?? []) : 'failed')
          if (!response.ok) {
            showSimpleError(getApiResponseErrorMessage(response))
          }
        },
      ),
    [topicId, attempts],
  )

  return (
    <fieldset className={classes.applicants}>
      <legend>Applicants</legend>
      <p>Optional. You can also add interviewees later or while you review applications.</p>
      {!applicants ? (
        <Loading>Loading applicants</Loading>
      ) : applicants === 'failed' ? (
        <LoadingFailed
          title='The applicants could not be loaded'
          headingLevel={3}
          onRetry={() => {
            setApplicants(undefined)
            setAttempts((count) => count + 1)
          }}
        />
      ) : applicants.length === 0 ? (
        <p>There are no open applications for this topic.</p>
      ) : (
        <SelectApplicantsList
          possibleInterviewApplicants={applicants}
          selectedApplicants={chosen}
          setSelectedApplicants={onChange}
        />
      )}
    </fieldset>
  )
}
