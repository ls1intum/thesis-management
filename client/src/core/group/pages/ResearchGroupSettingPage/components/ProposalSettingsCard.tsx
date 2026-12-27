import type { ISettingsCardProps } from '@/core/group/hooks/useSaveSettings'
import { useSaveSettings } from '@/core/group/hooks/useSaveSettings'
import { ResearchGroupSettingsCard } from './ResearchGroupSettingsCard'
import { SettingSwitch } from './SettingSwitch'

const ProposalSettingsCard = ({ settings, onSaved }: ISettingsCardProps) => {
  const save = useSaveSettings()

  return (
    <ResearchGroupSettingsCard title='Proposal phase'>
      <SettingSwitch
        label='Theses start with a proposal'
        hint='Turn this off if your group does not use proposals: theses then start with the writing phase. It only affects theses that are created or accepted from now on.'
        checked={settings.phaseSettings.proposalPhaseActive}
        onSwitch={async (proposalPhaseActive) => {
          const saved = await save({ phaseSettings: { proposalPhaseActive } })
          if (saved) {
            onSaved({ phaseSettings: saved.phaseSettings })
          }
        }}
      />
    </ResearchGroupSettingsCard>
  )
}

export default ProposalSettingsCard
