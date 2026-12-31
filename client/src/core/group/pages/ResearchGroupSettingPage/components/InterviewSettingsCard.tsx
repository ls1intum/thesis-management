import type { ISettingsCardProps } from '@/core/group/hooks/useSaveSettings'
import { useSaveSettings } from '@/core/group/hooks/useSaveSettings'
import { useStoredForm } from '@/core/group/hooks/useStoredForm'
import { useSaveBar } from '@/core/hooks/save-bar'
import { SwitchField } from '@/core/ui/SwitchField'
import { showSimpleSuccess } from '@/core/utils/notification'
import { ResearchGroupSettingsCard } from './ResearchGroupSettingsCard'

/** Whether the group uses interviews. */
const InterviewSettingsCard = ({ settings, onSaved }: ISettingsCardProps) => {
  const save = useSaveSettings()

  const form = useStoredForm({
    interviewsEnabled: settings.featureSettings?.interviewsEnabled ?? true,
  })
  const { value: checked, onChange } = form.field('interviewsEnabled')

  const formProps = useSaveBar(form, async (featureSettings) => {
    const saved = await save({ featureSettings })

    if (saved) {
      onSaved({ featureSettings: saved.featureSettings })
      showSimpleSuccess('Interviews saved.')
    }
  })

  return (
    <ResearchGroupSettingsCard title='Interviews'>
      <form noValidate {...formProps}>
        <SwitchField
          label='The group uses interviews'
          hint='Turn this off if your group decides about applications without interviews: the interview pages and buttons are then hidden. Interviews that are already running can still be completed.'
          checked={checked}
          onChange={onChange}
        />
      </form>
    </ResearchGroupSettingsCard>
  )
}

export default InterviewSettingsCard
