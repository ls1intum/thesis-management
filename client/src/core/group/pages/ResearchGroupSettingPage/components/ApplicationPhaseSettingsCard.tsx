import { Alert, Divider, Group, NumberInput, Stack, Switch, Text } from '@mantine/core'
import { ResearchGroupSettingsCard } from '@/core/group/pages/ResearchGroupSettingPage/components/ResearchGroupSettingsCard'
import { doRequest } from '@/core/requests/request'
import { useParams } from 'react-router'
import { showSimpleError } from '@/core/utils/notification'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import type { IResearchGroupSettings } from '@/core/group/requests/responses/researchGroupSettings'
import { WarningCircleIcon } from '@phosphor-icons/react'
import type { ReactNode } from 'react'

interface ApplicationPhaseSettingsCard {
  automaticRejectionEnabledSettings: boolean
  setAutomaticRejectionEnabledSettings: (value: boolean) => void
  rejectDurationSettings: number
  setRejectDurationSettings: (value: number) => void
  /** Further application settings, shown below automatic rejection. */
  children?: ReactNode
}

const ApplicationPhaseSettingsCard = ({
  automaticRejectionEnabledSettings,
  rejectDurationSettings,
  setAutomaticRejectionEnabledSettings,
  setRejectDurationSettings,
  children,
}: ApplicationPhaseSettingsCard) => {
  const { researchGroupId } = useParams<{ researchGroupId: string }>()

  const updateAutiomaticRejectionSettings = (enable: boolean, duration: number | string) => {
    const durationValue = typeof duration === 'number' ? duration : Number(duration)
    doRequest<IResearchGroupSettings>(
      `/v2/research-group-settings/${researchGroupId}`,
      {
        method: 'POST',
        requiresAuth: true,
        data: {
          rejectSettings: {
            automaticRejectEnabled: enable,
            rejectDuration: durationValue,
          },
        },
      },
      (res) => {
        if (res.ok) {
          if (
            res.data.rejectSettings.automaticRejectEnabled !== automaticRejectionEnabledSettings
          ) {
            setAutomaticRejectionEnabledSettings(res.data.rejectSettings.automaticRejectEnabled)
          }
          if (res.data.rejectSettings.rejectDuration !== rejectDurationSettings) {
            setRejectDurationSettings(res.data.rejectSettings.rejectDuration)
          }
        } else {
          showSimpleError(getApiResponseErrorMessage(res))
        }
      },
    )
  }

  return (
    <ResearchGroupSettingsCard
      title='Application Settings'
      subtle='Configure settings related to application handling of this research group.'
    >
      <Stack>
        <Group justify='space-between' align='center' wrap='nowrap'>
          <Stack gap={2}>
            <Text size='sm' fw={500}>
              {`${automaticRejectionEnabledSettings ? 'Disable' : 'Enable'} automatic rejection`}
            </Text>
            <Text size='xs' c='dimmed'>
              Automatically reject applications after a specified time period.
            </Text>
          </Stack>
          <Switch
            checked={automaticRejectionEnabledSettings}
            onChange={(event) => {
              setAutomaticRejectionEnabledSettings(event.currentTarget.checked)
              updateAutiomaticRejectionSettings(event.currentTarget.checked, rejectDurationSettings)
            }}
          />
        </Group>
        {!automaticRejectionEnabledSettings && (
          <Alert
            variant='light'
            color='orange'
            title='Automatic Rejection Warning'
            icon={<WarningCircleIcon size={16} />}
            mt='md'
          >
            Enabling automatic rejection will cause all open applications older than your set
            rejection time period to be rejected daily at 9:00 AM. Please review your application
            list before activating this feature to ensure no suitable candidates are unintentionally
            rejected.
          </Alert>
        )}
        {automaticRejectionEnabledSettings && (
          <Group ml={'1rem'} wrap='nowrap'>
            <Divider orientation='vertical' />
            <Stack gap={2} w={'100%'}>
              <Text size='sm' fw={500}>
                Rejection Time Period
              </Text>
              <Text size='xs' c='dimmed'>
                Automatically reject applications after the selected number of weeks. The period
                starts after the application deadline, or if none is set, after the intended start
                date, otherwise from the application creation date. Applicants are never rejected
                earlier than two weeks after applying.
              </Text>
              <NumberInput
                placeholder="Don't enter less than 2 weeks"
                min={2}
                suffix=' weeks'
                value={rejectDurationSettings}
                pt={6}
                onChange={(value) => {
                  setRejectDurationSettings(typeof value === 'number' ? value : Number(value))
                  updateAutiomaticRejectionSettings(automaticRejectionEnabledSettings, value)
                }}
                w={'100%'}
              />
            </Stack>
          </Group>
        )}
        {children}
      </Stack>
    </ResearchGroupSettingsCard>
  )
}

export default ApplicationPhaseSettingsCard
