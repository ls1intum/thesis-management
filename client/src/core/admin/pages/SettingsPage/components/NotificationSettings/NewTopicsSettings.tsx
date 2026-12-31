import { useEffect, useState } from 'react'
import { thesisTypeOptions } from '@/core/config/options'
import { useManagementAccess } from '@/core/hooks/authentication'
import { useResearchGroups } from '@/core/hooks/fetcher'
import { useForm } from '@/core/hooks/form'
import { useSaveBar } from '@/core/hooks/save-bar'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import type { ITopicSubscriptions } from '@/core/topic/requests/topicSubscriptions'
import {
  loadTopicSubscriptions,
  replaceTopicSubscriptions,
} from '@/core/topic/requests/topicSubscriptions'
import { MultiSelectField } from '@/core/ui/MultiSelectField'
import { Section } from '@/core/ui/Section'
import { SelectField } from '@/core/ui/SelectField'
import { Stack } from '@/core/ui/Stack'
import { SwitchField } from '@/core/ui/SwitchField'
import { showSimpleError, showSimpleSuccess } from '@/core/utils/notification'

const ALL_TYPES = 'ALL'

const toValues = ({ researchGroupIds = [], thesisType = ALL_TYPES }: ITopicSubscriptions) => ({
  isOn: researchGroupIds.length > 0,
  researchGroupIds,
  thesisType,
})

/** Emails about the new topics of chosen research groups. Staff members only see it if they get such emails. */
export const NewTopicsSettings = () => {
  const [subscriptions, setSubscriptions] = useState<ITopicSubscriptions>()
  const managementAccess = useManagementAccess()

  useEffect(
    () =>
      loadTopicSubscriptions((response) => {
        if (response.ok) {
          setSubscriptions(response.data)
        } else {
          showSimpleError(getApiResponseErrorMessage(response))
        }
      }),
    [],
  )

  if (!subscriptions || (managementAccess && !subscriptions.researchGroupIds)) {
    return null
  }
  return <NewTopicsForm subscriptions={subscriptions} />
}

const NewTopicsForm = ({ subscriptions }: { subscriptions: ITopicSubscriptions }) => {
  const researchGroups = useResearchGroups()
  const form = useForm({
    initialValues: toValues(subscriptions),
    validate: ({ isOn, researchGroupIds }) => ({
      researchGroupIds:
        isOn && researchGroupIds.length === 0 ? 'Choose at least one research group.' : undefined,
    }),
  })
  const { isOn } = form.values

  const formProps = useSaveBar(form, async ({ researchGroupIds, thesisType }) => {
    const response = await replaceTopicSubscriptions({
      researchGroupIds: isOn ? researchGroupIds : [],
      thesisType: thesisType === ALL_TYPES ? undefined : thesisType,
    })

    if (response.ok) {
      form.reset(toValues(response.data))
      showSimpleSuccess('Emails about new topics saved.')
    } else {
      showSimpleError(getApiResponseErrorMessage(response))
    }
  })

  return (
    <form noValidate {...formProps}>
      <Section title='Emails about new topics'>
        <Stack>
          <SwitchField
            label='New topics'
            hint='Receive one summary email per day when research groups that you choose publish new topics. No new topics, no email.'
            checked={isOn}
            onChange={(checked) => form.setValue('isOn', checked)}
          />
          {isOn && researchGroups && (
            <>
              <MultiSelectField
                label='Research groups'
                required
                placeholder='Search for research groups'
                options={researchGroups.map(({ id, name }) => ({ value: id, label: name }))}
                {...form.field('researchGroupIds')}
              />
              <SelectField
                label='Thesis type'
                options={[{ value: ALL_TYPES, label: 'All thesis types' }, ...thesisTypeOptions()]}
                {...form.field('thesisType')}
              />
            </>
          )}
        </Stack>
      </Section>
    </form>
  )
}
