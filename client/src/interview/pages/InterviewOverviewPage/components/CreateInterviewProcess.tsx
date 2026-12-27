import { useEffect, useState } from 'react'
import { Button, Message } from '@tumaet/ui-react'
import { useForm } from '@/core/hooks/form'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import type { PaginationResponse } from '@/core/requests/responses/pagination'
import { Loading } from '@/core/ui/Loading'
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
  const topics = useInterviewTopics()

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
          <Button type='submit' loading={form.submitting}>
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

  useEffect(
    () =>
      doRequest<PaginationResponse<ITopicInterviewProcess>>(
        '/v2/topics/interview-topics',
        { method: 'GET', requiresAuth: true, params: { limit: -1 } },
        (response) => {
          if (response.ok) {
            setTopics(response.data.content ?? [])
          } else {
            showSimpleError(getApiResponseErrorMessage(response))
          }
        },
      ),
    [],
  )

  return topics
}

interface IApplicantsChoiceProps {
  topicId: string
  /** Ids of the applications. */
  chosen: string[]
  onChange: (chosen: string[]) => void
}

const ApplicantsChoice = ({ topicId, chosen, onChange }: IApplicantsChoiceProps) => {
  const [applicants, setApplicants] = useState<IApplicationInterviewProcess[]>()

  useEffect(
    () =>
      doRequest<PaginationResponse<IApplicationInterviewProcess>>(
        '/v2/applications/interview-applications',
        { method: 'GET', requiresAuth: true, params: { topicId, limit: -1 } },
        (response) => {
          setApplicants(response.ok ? (response.data.content ?? []) : [])
          if (!response.ok) {
            showSimpleError(getApiResponseErrorMessage(response))
          }
        },
      ),
    [topicId],
  )

  return (
    <fieldset className={classes.applicants}>
      <legend>Applicants</legend>
      <p>Optional. You can also add interviewees later or while you review applications.</p>
      {!applicants && <Loading>Loading applicants</Loading>}
      {applicants?.length === 0 && <p>There are no open applications for this topic.</p>}
      {applicants && applicants.length > 0 && (
        <SelectApplicantsList
          possibleInterviewApplicants={applicants}
          selectedApplicants={chosen}
          setSelectedApplicants={onChange}
        />
      )}
    </fieldset>
  )
}
