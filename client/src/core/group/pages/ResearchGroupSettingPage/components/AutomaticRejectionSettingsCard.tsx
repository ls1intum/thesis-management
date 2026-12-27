import { WarningCircleIcon } from '@phosphor-icons/react'
import { Message } from '@tumaet/ui-react'
import type { ISettingsCardProps } from '@/core/group/hooks/useSaveSettings'
import { useSaveSettings } from '@/core/group/hooks/useSaveSettings'
import type { IResearchGroupSettingsReject } from '@/core/group/requests/responses/researchGroupSettings'
import { showSimpleSuccess } from '@/core/utils/notification'
import { ResearchGroupSettingsCard } from './ResearchGroupSettingsCard'
import { SettingNumberForm } from './SettingNumberForm'
import { SettingSwitch } from './SettingSwitch'

const MIN_WEEKS = 2

const AutomaticRejectionSettingsCard = ({ settings, onSaved }: ISettingsCardProps) => {
  const save = useSaveSettings()
  const { rejectSettings } = settings

  const saveChanges = async (changes: Partial<IResearchGroupSettingsReject>) => {
    const saved = await save({ rejectSettings: { ...rejectSettings, ...changes } })

    if (saved) {
      onSaved({ rejectSettings: saved.rejectSettings })
    }
    return saved
  }

  return (
    <ResearchGroupSettingsCard title='Automatic rejection'>
      <SettingSwitch
        label='Reject old applications automatically'
        hint='Applications that nobody has decided on are rejected after a number of weeks.'
        checked={rejectSettings.automaticRejectEnabled}
        onSwitch={(automaticRejectEnabled) => saveChanges({ automaticRejectEnabled })}
      />
      {rejectSettings.automaticRejectEnabled ? (
        <SettingNumberForm
          label='Rejection period in weeks'
          hint='The period starts after the application deadline of the topic. Without a deadline it starts at the intended start date, otherwise when the application was sent. Nobody is rejected earlier than two weeks after applying.'
          min={MIN_WEEKS}
          value={rejectSettings.rejectDuration}
          saveLabel='Save rejection period'
          onSave={async (rejectDuration) => {
            if (await saveChanges({ rejectDuration })) {
              showSimpleSuccess('Rejection period saved.')
            }
          }}
        />
      ) : (
        <Message severity='warn' icon={<WarningCircleIcon />}>
          Look through the open applications before you turn this on. From then on, every day at
          9:00, all applications that are older than the rejection period (
          {rejectSettings.rejectDuration} weeks) are rejected.
        </Message>
      )}
    </ResearchGroupSettingsCard>
  )
}

export default AutomaticRejectionSettingsCard
