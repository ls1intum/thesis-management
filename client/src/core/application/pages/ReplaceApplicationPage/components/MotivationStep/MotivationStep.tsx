import type { ITopic } from '@/core/topic/requests/responses/topic'
import { isNotEmpty, useForm } from '@mantine/form'
import { Accordion, Button, Select, Stack, TextInput } from '@mantine/core'
import { RichTextField } from '@/core/ui/rich-text/RichTextField'
import { useEffect, useState } from 'react'
import { doRequest } from '@/core/requests/request'
import { showSimpleError } from '@/core/utils/notification'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { DateInput } from '@mantine/dates'
import { getHtmlTextLength } from '@/core/utils/validation'
import { GLOBAL_CONFIG } from '@/core/config/global'
import type { IApplication } from '@/core/application/requests/responses/application'
import TopicAccordionItem from '@/core/topic/components/TopicAccordionItem/TopicAccordionItem'
import { formatThesisType } from '@/core/utils/format'
import type { PaginationResponse } from '@/core/requests/responses/pagination'
import type { ILightResearchGroup } from '@/core/group/requests/responses/researchGroup'
import { useApplicationLimit } from '@/core/hooks/fetcher'
import ApplicationLimitInfo from '@/core/application/components/ApplicationLimitInfo/ApplicationLimitInfo'
import { isApplicationLimitReached } from '@/core/application/requests/responses/applicationLimit'

interface IMotivationStepProps {
  topic: ITopic | undefined
  application: IApplication | undefined
  onComplete: () => unknown
  consentToPrivacyPolicy: boolean
}

interface IMotivationStepForm {
  thesisTitle: string
  researchGroupId: string
  thesisType: string | null
  desiredStartDate: Date | null
  motivation: string
}

const MotivationStep = (props: IMotivationStepProps) => {
  const { topic, application, onComplete, consentToPrivacyPolicy } = props

  const [researchGroups, setResearchGroups] = useState<PaginationResponse<ILightResearchGroup>>()
  const [loading, setLoading] = useState(false)

  const mergedTopic = application?.topic ?? topic

  const form = useForm<IMotivationStepForm>({
    mode: 'controlled',
    initialValues: {
      thesisTitle: '',
      researchGroupId: '',
      thesisType: null,
      desiredStartDate: new Date(),
      motivation: '',
    },
    validateInputOnBlur: true,
    validate: {
      thesisTitle: (value) => {
        if (!mergedTopic && !value) {
          return 'Please state your suggested thesis title'
        }
      },
      researchGroupId: isNotEmpty('Please select a research group'),
      thesisType: isNotEmpty('Please state your thesis type'),
      desiredStartDate: isNotEmpty('Please state your desired start date'),
      motivation: (value) => {
        if (!value) {
          return 'Please state your motivation'
        } else if (getHtmlTextLength(value) > 1000) {
          return 'The maximum allowed number of characters is 1000'
        }
      },
    },
  })

  useEffect(() => {
    if (application) {
      form.setValues({
        motivation: application.motivation,
        desiredStartDate: new Date(application.desiredStartDate),
        thesisType: application.thesisType,
        thesisTitle: application.thesisTitle ?? '',
        researchGroupId: application.researchGroup.id,
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- form is stable and `application` itself is captured via applicationId; rerunning on full application identity would loop
  }, [application?.applicationId])

  useEffect(() => {
    if (mergedTopic) {
      setResearchGroups({
        content: mergedTopic.researchGroup ? [mergedTopic.researchGroup] : [],
        totalPages: 1,
        totalElements: mergedTopic.researchGroup ? 1 : 0,
        last: true,
        pageNumber: 0,
        pageSize: -1,
      })
      form.setValues({ researchGroupId: mergedTopic.researchGroup.id })
      return
    }

    setLoading(true)
    return doRequest<PaginationResponse<ILightResearchGroup>>(
      '/v2/research-groups',
      {
        method: 'GET',
        requiresAuth: true,
        params: {
          page: 0,
          limit: -1,
        },
      },
      (res) => {
        if (res.ok) {
          setResearchGroups({
            ...res.data,
            content: res.data.content,
          })

          if ((res.data.content ?? []).length === 1) {
            form.setValues({ researchGroupId: (res.data.content ?? [])[0].id })
          }
        } else {
          showSimpleError(getApiResponseErrorMessage(res))

          setResearchGroups({
            content: [],
            totalPages: 0,
            totalElements: 0,
            last: true,
            pageNumber: 0,
            pageSize: -1,
          })
        }
        setLoading(false)
      },
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps -- form is stable; only re-run when the merged topic changes
  }, [mergedTopic])

  const applicationLimit = useApplicationLimit(form.values.researchGroupId)
  // An application cannot move to another research group and already counts towards its group's limit, so
  // editing it is always possible.
  const limitApplies = !application
  const limitReached = limitApplies && isApplicationLimitReached(applicationLimit)

  const onSubmit = async (values: IMotivationStepForm) => {
    setLoading(true)

    try {
      const response = await doRequest(
        application ? `/v2/applications/${application.applicationId}` : '/v2/applications',
        {
          method: application ? 'PUT' : 'POST',
          requiresAuth: true,
          data: {
            topicId: mergedTopic?.topicId,
            researchGroupId: values.researchGroupId,
            thesisTitle: values.thesisTitle || null,
            thesisType: values.thesisType,
            desiredStartDate: values.desiredStartDate,
            motivation: values.motivation,
            // Forward the consent state from UserInformationForm (step 1). The server validates
            // this flag and records a consent timestamp (GDPR Art. 7(1)).
            // On updates (PUT), the field is omitted because the server ignores it.
            ...(application ? {} : { consentToPrivacyPolicy }),
          },
        },
      )

      if (response.ok) {
        onComplete()
      } else {
        showSimpleError(getApiResponseErrorMessage(response))
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={form.onSubmit((values) => onSubmit(values))}>
      <Stack gap='md'>
        {mergedTopic ? (
          <Accordion variant='separated'>
            <TopicAccordionItem topic={mergedTopic} />
          </Accordion>
        ) : (
          <TextInput
            label='Suggested Thesis Title'
            required={true}
            {...form.getInputProps('thesisTitle')}
          />
        )}
        <Select
          label='Research Group'
          required
          nothingFoundMessage={!loading ? 'Nothing found...' : 'Loading...'}
          // An application stays in its research group; a different group needs a new application.
          disabled={Boolean(mergedTopic) || Boolean(application)}
          data={(researchGroups?.content ?? []).map((researchGroup: ILightResearchGroup) => ({
            label: researchGroup.name,
            value: researchGroup.id,
          }))}
          {...form.getInputProps('researchGroupId')}
        />
        <ApplicationLimitInfo limit={applicationLimit} showLimitReached={limitApplies} />
        <Select
          label='Thesis Type'
          required={true}
          data={(mergedTopic?.thesisTypes ?? Object.keys(GLOBAL_CONFIG.thesis_types)).map(
            (thesisType) => ({
              label: formatThesisType(thesisType),
              value: thesisType,
            }),
          )}
          {...form.getInputProps('thesisType')}
        />
        <DateInput
          label='Desired Start Date'
          valueFormat='YYYY-MM-DD'
          required={true}
          {...form.getInputProps('desiredStartDate')}
          onChange={(date) => form.setFieldValue('desiredStartDate', date ? new Date(date) : null)}
        />
        <RichTextField
          label='Motivation'
          required={true}

          maxLength={1000}
          {...form.getInputProps('motivation')}
          value={form.values.motivation}
        />
        <Button
          type='submit'
          ml='auto'
          disabled={!form.isValid() || limitReached}
          loading={loading}
        >
          {application ? 'Update Application' : 'Submit Application'}
        </Button>
      </Stack>
    </form>
  )
}

export default MotivationStep
