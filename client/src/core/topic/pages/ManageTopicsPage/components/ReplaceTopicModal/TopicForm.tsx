import type { FormEvent } from 'react'
import { useEffect, useState } from 'react'
import { Button } from '@tumaet/ui-react'
import { thesisTypeOptions } from '@/core/config/options'
import type { ILightResearchGroup } from '@/core/group/requests/responses/researchGroup'
import { useHasGroupAccess, useUser } from '@/core/hooks/authentication'
import { useForm } from '@/core/hooks/form'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import type { PaginationResponse } from '@/core/requests/responses/pagination'
import { useTopicsContext } from '@/core/topic/providers/TopicsProvider/hooks'
import type { ITopic } from '@/core/topic/requests/responses/topic'
import { TopicState, toTopicOverview } from '@/core/topic/requests/responses/topic'
import { DateField } from '@/core/ui/DateField'
import { ModalBody } from '@/core/ui/Modal'
import { MultiSelectField } from '@/core/ui/MultiSelectField'
import { RichTextField } from '@/core/ui/rich-text/RichTextField'
import { SearchSelectField } from '@/core/ui/SearchSelectField'
import { TextField } from '@/core/ui/TextField'
import uiClasses from '@/core/ui/ui.module.css'
import { UsersField } from '@/core/user/components/PeopleField/UsersField'
import type { IMinimalUser } from '@/core/user/requests/responses/user'
import { startOfDay } from '@/core/utils/date'
import { showSimpleError, showSimpleSuccess } from '@/core/utils/notification'

interface ITopicForm {
  title: string
  thesisTypes: string[]
  examinerIds: string[]
  supervisorIds: string[]
  researchGroupId: string | null
  intendedStart: Date | null
  applicationDeadline: Date | null
  problemStatement: string
  requirements: string
  goals: string
  references: string
}

const toDate = (value: string | null | undefined) => (value ? new Date(value) : null)

const toForm = (topic: ITopic | undefined): ITopicForm => ({
  title: topic?.title ?? '',
  thesisTypes: topic?.thesisTypes ?? [],
  examinerIds: (topic?.examiners ?? []).map(({ userId }) => userId),
  supervisorIds: (topic?.supervisors ?? []).map(({ userId }) => userId),
  researchGroupId: topic?.researchGroup?.id ?? null,
  intendedStart: toDate(topic?.intendedStart),
  applicationDeadline: toDate(topic?.applicationDeadline),
  problemStatement: topic?.problemStatement ?? '',
  requirements: topic?.requirements ?? '',
  goals: topic?.goals ?? '',
  references: topic?.references ?? '',
})

/** Today, or the date the topic already has: a date in the past must not keep people from saving. */
const firstDay = (current: Date | null) => {
  const today = startOfDay(new Date())
  return current && current < today ? current : today
}

const validateDay = (value: Date | null, current: Date | null) =>
  value && value.getTime() !== current?.getTime() && value < startOfDay(new Date())
    ? 'Choose today or a later day'
    : undefined

interface ITopicFormProps {
  /** Topic to edit. Without it, a new one is created. */
  topic?: ITopic
  onClose: () => void
}

export const TopicForm = ({ topic, onClose }: ITopicFormProps) => {
  const { addTopic, updateTopic } = useTopicsContext()
  const user = useUser()
  const isAdmin = useHasGroupAccess('admin')
  /** `undefined` while they are loading. */
  const [researchGroups, setResearchGroups] = useState<ILightResearchGroup[]>()
  const [groupHeads, setGroupHeads] = useState<IMinimalUser[]>([])
  const [initialValues] = useState(() => toForm(topic))

  // The server ties everybody except administrators to one research group and rejects topics of other groups
  const ownGroup = {
    id: topic?.researchGroup?.id ?? user?.researchGroupId ?? null,
    name: topic?.researchGroup?.name ?? user?.researchGroupName ?? '',
  }
  const groupOf = (values: ITopicForm) => (isAdmin ? values.researchGroupId : ownGroup.id)

  const { field, setLoadedValue, isDirty, submitting, onSubmit } = useForm({
    initialValues,
    validate: (values) => ({
      title: values.title.trim() ? undefined : 'Enter a title',
      examinerIds: values.examinerIds.length > 0 ? undefined : 'Choose an examiner',
      supervisorIds: values.supervisorIds.length > 0 ? undefined : 'Choose at least one supervisor',
      researchGroupId: groupOf(values)
        ? undefined
        : isAdmin
          ? 'Choose a research group'
          : 'You do not belong to a research group yet. Ask an administrator to add you to one.',
      intendedStart: validateDay(values.intendedStart, initialValues.intendedStart),
      applicationDeadline: validateDay(
        values.applicationDeadline,
        initialValues.applicationDeadline,
      ),
      problemStatement: values.problemStatement ? undefined : 'Describe the problem',
    }),
  })

  const isNew = !topic
  useEffect(() => {
    if (!isAdmin) {
      return
    }

    return doRequest<PaginationResponse<ILightResearchGroup>>(
      '/v2/research-groups',
      { method: 'GET', requiresAuth: true, params: { page: 0, limit: -1 } },
      (response) => {
        if (!response.ok) {
          showSimpleError(getApiResponseErrorMessage(response))
          setResearchGroups([])
          return
        }

        const groups = response.data.content ?? []
        setResearchGroups(groups)

        // An existing topic keeps its examiner
        if (isNew && groups.length === 1) {
          const [{ id, head }] = groups
          setGroupHeads(head ? [head] : [])
          setLoadedValue('researchGroupId', id)
          setLoadedValue('examinerIds', head?.userId ? [head.userId] : [])
        }
      },
    )
  }, [isAdmin, isNew, setLoadedValue])

  const save = async (values: ITopicForm, isDraft: boolean) => {
    const response = await doRequest<ITopic>(topic ? `/v2/topics/${topic.topicId}` : '/v2/topics', {
      method: topic ? 'PUT' : 'POST',
      requiresAuth: true,
      data: {
        title: values.title,
        thesisTypes: values.thesisTypes.length > 0 ? values.thesisTypes : null,
        problemStatement: values.problemStatement,
        requirements: values.requirements,
        goals: values.goals,
        references: values.references,
        examinerIds: values.examinerIds,
        supervisorIds: values.supervisorIds,
        researchGroupId: groupOf(values),
        intendedStart: values.intendedStart,
        applicationDeadline: values.applicationDeadline,
        isDraft,
      },
    })

    if (!response.ok) {
      showSimpleError(getApiResponseErrorMessage(response))
      return
    }

    const overview = toTopicOverview(response.data)
    if (topic) {
      updateTopic(overview)
    } else {
      addTopic(overview)
    }
    onClose()
    showSimpleSuccess(successMessage(topic, isDraft))
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    const { submitter } = event.nativeEvent as SubmitEvent
    const isDraft = submitter instanceof HTMLButtonElement && submitter.value === 'draft'
    return onSubmit((values) => save(values, isDraft))(event)
  }

  const canBeDraft = isNew || topic.state === TopicState.DRAFT

  const groupOptions = [...(researchGroups ?? [])]
  if (topic?.researchGroup && !groupOptions.some(({ id }) => id === topic.researchGroup.id)) {
    groupOptions.push(topic.researchGroup)
  }

  return (
    <ModalBody
      unsaved={isDirty}
      submitting={submitting}
      onSubmit={submit}
      actions={
        <>
          {/* The first button is the one that Enter presses: nobody publishes a topic by accident */}
          {canBeDraft && (
            <Button
              type='submit'
              value='draft'
              variant='outlined'
              severity='secondary'
              loading={submitting}
            >
              Save as draft
            </Button>
          )}
          <Button type='submit' value='topic' loading={submitting}>
            {isNew ? 'Create topic' : canBeDraft ? 'Publish topic' : 'Save changes'}
          </Button>
        </>
      }
    >
      <TextField label='Title' required {...field('title')} />
      <MultiSelectField
        label='Thesis types'
        placeholder='All thesis types'
        options={thesisTypeOptions()}
        {...field('thesisTypes')}
      />
      <div className={uiClasses.fields}>
        <UsersField
          label='Examiner'
          required
          single
          groups={['supervisor']}
          knownUsers={topic?.examiners ?? groupHeads}
          {...field('examinerIds')}
        />
        <UsersField
          label='Supervisors'
          required
          groups={['advisor', 'supervisor']}
          knownUsers={topic?.supervisors}
          {...field('supervisorIds')}
        />
      </div>
      {isAdmin ? (
        <SearchSelectField
          label='Research group'
          required
          disabled={!researchGroups}
          placeholder={researchGroups ? undefined : 'Loading…'}
          options={groupOptions.map(({ id, name }) => ({ value: id, label: name }))}
          {...field('researchGroupId')}
        />
      ) : (
        <TextField
          label='Research group'
          hint='Only administrators can change the research group of a topic.'
          readOnly
          value={ownGroup.name}
          onChange={() => undefined}
          error={field('researchGroupId').error}
        />
      )}
      <div className={uiClasses.fields}>
        <DateField
          label='Intended start'
          min={firstDay(initialValues.intendedStart)}
          {...field('intendedStart')}
        />
        <DateField
          label='Application deadline'
          hint='Students can apply until the end of this day.'
          min={firstDay(initialValues.applicationDeadline)}
          {...field('applicationDeadline')}
        />
      </div>
      <RichTextField label='Problem statement' required {...field('problemStatement')} />
      <RichTextField label='Requirements' {...field('requirements')} />
      <RichTextField label='Goals' {...field('goals')} />
      <RichTextField label='References' {...field('references')} />
    </ModalBody>
  )
}

const successMessage = (topic: ITopic | undefined, isDraft: boolean) => {
  if (isDraft) {
    return 'Draft saved'
  }
  if (!topic) {
    return 'Topic created successfully'
  }
  return topic.state === TopicState.DRAFT ? 'Topic published' : 'Topic updated successfully'
}
