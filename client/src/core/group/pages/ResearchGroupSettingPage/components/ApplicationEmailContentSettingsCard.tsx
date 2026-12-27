import type { ISettingsCardProps } from '@/core/group/hooks/useSaveSettings'
import { useSaveSettings } from '@/core/group/hooks/useSaveSettings'
import { ResearchGroupSettingsCard } from './ResearchGroupSettingsCard'
import { SettingSwitch } from './SettingSwitch'

const ApplicationEmailContentSettingsCard = ({ settings, onSaved }: ISettingsCardProps) => {
  const save = useSaveSettings()

  return (
    <ResearchGroupSettingsCard
      title='Application email content'
      subtle='What supervisors and examiners get in the email about a new application.'
    >
      <SettingSwitch
        label='Include personal details and attachments'
        hint='The email then contains motivation, skills, interests and studies of the student, with the CV and the reports attached. Otherwise it is a short email with the name, the thesis topic and a link, and your own template for new applications is not used.'
        checked={settings.applicationEmailSettings.includeApplicationDataInEmail}
        onSwitch={async (includeApplicationDataInEmail) => {
          const saved = await save({ applicationEmailSettings: { includeApplicationDataInEmail } })
          if (saved) {
            onSaved({ applicationEmailSettings: saved.applicationEmailSettings })
          }
        }}
      />
    </ResearchGroupSettingsCard>
  )
}

export default ApplicationEmailContentSettingsCard
