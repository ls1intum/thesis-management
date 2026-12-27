import type { ISettingsCardProps } from '@/core/group/hooks/useSaveSettings'
import { useSaveSettings } from '@/core/group/hooks/useSaveSettings'
import type { IResearchGroupSettingsApplicationLimit } from '@/core/group/requests/responses/researchGroupSettings'
import { showSimpleSuccess } from '@/core/utils/notification'
import { ResearchGroupSettingsCard } from './ResearchGroupSettingsCard'
import { SettingNumberForm } from './SettingNumberForm'
import { SettingSwitch } from './SettingSwitch'

/** Limit on the open applications a student can have in the group. */
const ApplicationLimitSettingsCard = ({ settings, onSaved }: ISettingsCardProps) => {
  const save = useSaveSettings()
  const { applicationLimitSettings } = settings

  const saveChanges = async (changes: Partial<IResearchGroupSettingsApplicationLimit>) => {
    const saved = await save({
      applicationLimitSettings: { ...applicationLimitSettings, ...changes },
    })

    if (saved) {
      onSaved({ applicationLimitSettings: saved.applicationLimitSettings })
    }
    return saved
  }

  return (
    <ResearchGroupSettingsCard title='Application limit'>
      <SettingSwitch
        label='Limit open applications per student'
        hint='Students can only have a certain number of open applications in this research group at the same time, including suggested topics. They see the limit before they apply.'
        checked={applicationLimitSettings.applicationLimitEnabled}
        onSwitch={(applicationLimitEnabled) => saveChanges({ applicationLimitEnabled })}
      />
      {applicationLimitSettings.applicationLimitEnabled && (
        <SettingNumberForm
          label='Maximum open applications per student'
          hint='Applications count as open until they are accepted or rejected, also during interviews. A lower maximum does not change existing applications.'
          min={1}
          value={applicationLimitSettings.maxOpenApplications}
          saveLabel='Save maximum'
          onSave={async (maxOpenApplications) => {
            if (await saveChanges({ maxOpenApplications })) {
              showSimpleSuccess('Maximum of open applications saved.')
            }
          }}
        />
      )}
    </ResearchGroupSettingsCard>
  )
}

export default ApplicationLimitSettingsCard
