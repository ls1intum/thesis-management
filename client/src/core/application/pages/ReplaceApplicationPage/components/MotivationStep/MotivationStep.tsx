import { useEffect, useState } from 'react'
import { Button } from '@tumaet/ui-react'
import { Link } from 'react-router'
import ApplicationLimitInfo from '@/core/application/components/ApplicationLimitInfo/ApplicationLimitInfo'
import type { IApplication } from '@/core/application/requests/responses/application'
import { isApplicationLimitReached } from '@/core/application/requests/responses/applicationLimit'
import LabeledItem from '@/core/components/LabeledItem/LabeledItem'
import { GLOBAL_CONFIG } from '@/core/config/global'
import type { ILightResearchGroup } from '@/core/group/requests/responses/researchGroup'
import { useApplicationLimit } from '@/core/hooks/fetcher'
import { useForm } from '@/core/hooks/form'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import type { PaginationResponse } from '@/core/requests/responses/pagination'
import type { ITopic } from '@/core/topic/requests/responses/topic'
import { DateField } from '@/core/ui/DateField'
import { SearchSelectField } from '@/core/ui/SearchSelectField'
import { Section } from '@/core/ui/Section'
import { SelectField } from '@/core/ui/SelectField'
import { Stack } from '@/core/ui/Stack'
import { TextField } from '@/core/ui/TextField'
import { RichTextField } from '@/core/ui/rich-text/RichTextField'
import uiClasses from '@/core/ui/ui.module.css'
import { formatThesisType } from '@/core/utils/format'
import { showSimpleError } from '@/core/utils/notification'
import { getHtmlTextLength } from '@/core/utils/validation'
import classes from './MotivationStep.module.css'

const MAX_TEXT_LENGTH = 1000

interface IMotivationStepProps {
  /** `undefined` for an own topic. */
  topic: ITopic | undefined
  /** A submitted application that is edited. */
  application: IApplication | undefined
  /** The server validates this flag and records a consent timestamp (GDPR Art. 7(1)). */
  consentToPrivacyPolicy: boolean
  onComplete: () => unknown
}

const MotivationStep = (props: IMotivationStepProps) => {
  const { application, onComplete, consentToPrivacyPolicy } = props

  const topic = application?.topic ?? props.topic
  // An application stays in its research group; a different group needs a new application
  const fixedGroup = application?.researchGroup ?? topic?.researchGroup
  const researchGroups = useGroupsForOwnTopics(!fixedGroup)

  const [initialValues] = useState(() => ({
    thesisTitle: application?.thesisTitle ?? '',
    researchGroupId: null as string | null,
    thesisType: application?.thesisType ?? null,
    desiredStartDate: (application
      ? new Date(application.desiredStartDate)
      : new Date()) as Date | null,
    motivation: application?.motivation ?? '',
  }))

  const offeredTypes = topic?.thesisTypes ?? Object.keys(GLOBAL_CONFIG.thesis_types)
  // The topic may have changed since the application was submitted
  const submittedType = application?.thesisType
  const thesisTypes =
    submittedType && !offeredTypes.includes(submittedType)
      ? [...offeredTypes, submittedType]
      : offeredTypes

  /** Where there is only one possibility, nobody has to choose. A choice for another topic may not fit any more. */
  const groupOf = ({ researchGroupId }: typeof initialValues) =>
    fixedGroup?.id ??
    researchGroupId ??
    (researchGroups?.length === 1 ? researchGroups[0].id : null)
  const typeOf = ({ thesisType }: typeof initialValues) => {
    if (thesisTypes.length === 1) {
      return thesisTypes[0]
    }
    return thesisType && thesisTypes.includes(thesisType) ? thesisType : null
  }

  const form = useForm({
    initialValues,
    validate: (values) => ({
      thesisTitle: topic || values.thesisTitle ? undefined : 'Enter a title for your topic.',
      researchGroupId: groupOf(values) ? undefined : 'Choose a research group.',
      thesisType: typeOf(values) ? undefined : 'Choose a thesis type.',
      desiredStartDate: values.desiredStartDate ? undefined : 'Choose when you want to start.',
      motivation: !values.motivation
        ? 'Describe your motivation.'
        : getHtmlTextLength(values.motivation) > MAX_TEXT_LENGTH
          ? `Use at most ${MAX_TEXT_LENGTH} characters.`
          : undefined,
    }),
  })

  const researchGroupId = groupOf(form.values)
  const applicationLimit = useApplicationLimit(researchGroupId ?? undefined)
  // An edited application already counts towards the limit of its group, so editing it is always possible
  const limitApplies = !application
  const limitReached = limitApplies && isApplicationLimitReached(applicationLimit)

  const submit = async (values: typeof initialValues) => {
    const response = await doRequest(
      application ? `/v2/applications/${application.applicationId}` : '/v2/applications',
      {
        method: application ? 'PUT' : 'POST',
        requiresAuth: true,
        data: {
          topicId: topic?.topicId,
          researchGroupId: groupOf(values),
          thesisTitle: topic && !application ? null : values.thesisTitle || null,
          thesisType: typeOf(values),
          desiredStartDate: values.desiredStartDate,
          motivation: values.motivation,
          // The server ignores the consent when an application is updated
          ...(application ? {} : { consentToPrivacyPolicy }),
        },
      },
    )

    if (response.ok) {
      onComplete()
    } else {
      showSimpleError(getApiResponseErrorMessage(response))
    }
  }

  return (
    <form onSubmit={(event) => void form.onSubmit(submit)(event)}>
      <Section>
        <Stack gap='md'>
          <div className={uiClasses.fields}>
            {topic ? (
              <LabeledItem
                label='Topic'
                value={
                  <Link to={`/topics/${topic.topicId}`} target='_blank'>
                    {topic.title}
                  </Link>
                }
              />
            ) : (
              <TextField
                label='Thesis title'
                hint='A working title for the topic you suggest'
                required
                {...form.field('thesisTitle')}
              />
            )}
            {fixedGroup ? (
              <LabeledItem label='Research group' value={fixedGroup.name} />
            ) : (
              <SearchSelectField
                label='Research group'
                placeholder='Choose'
                required
                options={(researchGroups ?? []).map(({ id, name }) => ({ value: id, label: name }))}
                {...form.field('researchGroupId')}
                value={researchGroupId}
              />
            )}
          </div>
          <ApplicationLimitInfo limit={applicationLimit} showLimitReached={limitApplies} />
          <div className={uiClasses.fields}>
            <SelectField
              label='Thesis type'
              placeholder='Choose'
              required
              options={thesisTypes.map((type) => ({ value: type, label: formatThesisType(type) }))}
              {...form.field('thesisType')}
              value={typeOf(form.values)}
            />
            <DateField label='Desired start date' required {...form.field('desiredStartDate')} />
          </div>
          <RichTextField
            label='Motivation'
            hint='Why do you want to write this thesis?'
            required
            maxLength={MAX_TEXT_LENGTH}
            {...form.field('motivation')}
          />
          <div className={classes.actions}>
            <Button type='submit' disabled={limitReached} loading={form.submitting}>
              {application ? 'Save changes' : 'Submit application'}
            </Button>
          </div>
        </Stack>
      </Section>
    </form>
  )
}

/** `undefined` while they are loading. */
const useGroupsForOwnTopics = (enabled: boolean) => {
  const [groups, setGroups] = useState<ILightResearchGroup[]>()

  useEffect(() => {
    if (enabled) {
      return doRequest<PaginationResponse<ILightResearchGroup>>(
        '/v2/research-groups',
        { method: 'GET', requiresAuth: true, params: { page: 0, limit: -1 } },
        (response) => {
          if (!response.ok) {
            showSimpleError(getApiResponseErrorMessage(response))
          }
          setGroups(response.ok ? (response.data.content ?? []) : [])
        },
      )
    }
  }, [enabled])

  return groups
}

export default MotivationStep
