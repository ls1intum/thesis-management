import type { ISettingsCardProps } from '@/core/group/hooks/useSaveSettings'
import { useSaveSettings } from '@/core/group/hooks/useSaveSettings'
import { useStoredForm } from '@/core/group/hooks/useStoredForm'
import { useSaveBar } from '@/core/hooks/save-bar'
import { SwitchField } from '@/core/ui/SwitchField'
import { showSimpleSuccess } from '@/core/utils/notification'
import { ResearchGroupSettingsCard } from './ResearchGroupSettingsCard'

const ApplicationEmailContentSettingsCard = ({ settings, onSaved }: ISettingsCardProps) => {
  const save = useSaveSettings()

  const form = useStoredForm({
    includeApplicationDataInEmail: settings.applicationEmailSettings.includeApplicationDataInEmail,
  })
  const { value: checked, onChange } = form.field('includeApplicationDataInEmail')

  const formProps = useSaveBar(form, async (applicationEmailSettings) => {
    const saved = await save({ applicationEmailSettings })

    if (saved) {
      onSaved({ applicationEmailSettings: saved.applicationEmailSettings })
      showSimpleSuccess('Application email content saved.')
    }
  })

  return (
    <ResearchGroupSettingsCard
      title='Application email content'
      subtle='What supervisors and examiners get in the email about a new application.'
    >
      <form noValidate {...formProps}>
        <SwitchField
          label='Include personal details and attachments'
          hint='The email then contains motivation, skills, interests and studies of the student, with the CV and the reports attached. Otherwise it is a short email with the name, the thesis topic and a link, and your own template for new applications is not used.'
          checked={checked}
          onChange={onChange}
        />
      </form>
    </ResearchGroupSettingsCard>
  )
}

export default ApplicationEmailContentSettingsCard
