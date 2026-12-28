import type { ISettingsCardProps } from '@/core/group/hooks/useSaveSettings'
import { useSaveSettings } from '@/core/group/hooks/useSaveSettings'
import { useStoredForm } from '@/core/group/hooks/useStoredForm'
import { useSaveBar } from '@/core/hooks/save-bar'
import { SwitchField } from '@/core/ui/SwitchField'
import { showSimpleSuccess } from '@/core/utils/notification'
import { ResearchGroupSettingsCard } from './ResearchGroupSettingsCard'

const ProposalSettingsCard = ({ settings, onSaved }: ISettingsCardProps) => {
  const save = useSaveSettings()

  const form = useStoredForm({ proposalPhaseActive: settings.phaseSettings.proposalPhaseActive })
  const { value: checked, onChange } = form.field('proposalPhaseActive')

  const formProps = useSaveBar(form, async (phaseSettings) => {
    const saved = await save({ phaseSettings })

    if (saved) {
      onSaved({ phaseSettings: saved.phaseSettings })
      showSimpleSuccess('Proposal phase saved.')
    }
  })

  return (
    <ResearchGroupSettingsCard title='Proposal phase'>
      <form noValidate {...formProps}>
        <SwitchField
          label='Theses start with a proposal'
          hint='Turn this off if your group does not use proposals: theses then start with the writing phase. It only affects theses that are created or accepted from now on.'
          checked={checked}
          onChange={onChange}
        />
      </form>
    </ResearchGroupSettingsCard>
  )
}

export default ProposalSettingsCard
