import { Divider, Group, NumberInput, Stack, Switch, Text } from '@mantine/core'
import { useParams } from 'react-router'
import { useState } from 'react'
import { doRequest } from '@/core/requests/request'
import { showSimpleError } from '@/core/utils/notification'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import type {
  IResearchGroupSettings,
  IResearchGroupSettingsApplicationLimit,
} from '@/core/group/requests/responses/researchGroupSettings'

interface IApplicationLimitSettingsProps {
  applicationLimitSettings: IResearchGroupSettingsApplicationLimit
  setApplicationLimitSettings: (value: IResearchGroupSettingsApplicationLimit) => void
}

/** Toggle and maximum for the limit on open applications per student, part of the Application Settings card. */
const ApplicationLimitSettings = ({
  applicationLimitSettings,
  setApplicationLimitSettings,
}: IApplicationLimitSettingsProps) => {
  const { researchGroupId } = useParams<{ researchGroupId: string }>()
  // The field may be empty or invalid while the user types; only valid maximums are saved.
  const [maxOpenApplicationsInput, setMaxOpenApplicationsInput] = useState<number | string>(
    applicationLimitSettings.maxOpenApplications,
  )

  const saveApplicationLimitSettings = (value: IResearchGroupSettingsApplicationLimit) => {
    setApplicationLimitSettings(value)

    doRequest<IResearchGroupSettings>(
      `/v2/research-group-settings/${researchGroupId}`,
      {
        method: 'POST',
        requiresAuth: true,
        data: { applicationLimitSettings: value },
      },
      (res) => {
        if (res.ok) {
          setApplicationLimitSettings(res.data.applicationLimitSettings)
        } else {
          showSimpleError(getApiResponseErrorMessage(res))
        }
      },
    )
  }

  return (
    <Stack>
      <Group justify='space-between' align='center' wrap='nowrap'>
        <Stack gap={2}>
          <Text size='sm' fw={500}>
            Limit open applications per student
          </Text>
          <Text size='xs' c='dimmed'>
            Limit how many open applications a student can have in this research group at the same
            time, including suggested topics.
          </Text>
        </Stack>
        <Switch
          aria-label='Limit open applications per student'
          checked={applicationLimitSettings.applicationLimitEnabled}
          onChange={(event) =>
            saveApplicationLimitSettings({
              ...applicationLimitSettings,
              applicationLimitEnabled: event.currentTarget.checked,
            })
          }
        />
      </Group>
      {applicationLimitSettings.applicationLimitEnabled && (
        <Group ml={'1rem'} wrap='nowrap'>
          <Divider orientation='vertical' />
          <Stack gap={2} w={'100%'}>
            <Text size='sm' fw={500}>
              Maximum Open Applications
            </Text>
            <Text size='xs' c='dimmed'>
              Applications that are not assessed or in the interview phase count as open. A slot is
              freed when an application is accepted or rejected. Lowering the maximum does not
              affect existing applications.
            </Text>
            <NumberInput
              aria-label='Maximum open applications per student'
              min={1}
              allowDecimal={false}
              allowNegative={false}
              value={maxOpenApplicationsInput}
              pt={6}
              onChange={(value) => {
                setMaxOpenApplicationsInput(value)

                if (typeof value === 'number' && value >= 1) {
                  saveApplicationLimitSettings({
                    ...applicationLimitSettings,
                    maxOpenApplications: value,
                  })
                }
              }}
              onBlur={() =>
                setMaxOpenApplicationsInput(applicationLimitSettings.maxOpenApplications)
              }
              w={'100%'}
            />
          </Stack>
        </Group>
      )}
    </Stack>
  )
}

export default ApplicationLimitSettings
