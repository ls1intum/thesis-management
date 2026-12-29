import type { ISettingsCardProps } from '@/core/group/hooks/useSaveSettings'
import { useSaveSettings } from '@/core/group/hooks/useSaveSettings'
import { useStoredForm } from '@/core/group/hooks/useStoredForm'
import { findNumberProblem } from '@/core/group/utils/validation'
import { useSaveBar } from '@/core/hooks/save-bar'
import { NumberField } from '@/core/ui/NumberField'
import { showSimpleSuccess } from '@/core/utils/notification'
import { ResearchGroupSettingsCard } from './ResearchGroupSettingsCard'

const MIN_MINUTES = 2

/** Usual length of a presentation. */
const PresentationSettingsCard = ({ settings, onSaved }: ISettingsCardProps) => {
  const save = useSaveSettings()

  const form = useStoredForm<{ duration: number | null }>(
    { duration: settings.presentationSettings.presentationSlotDuration },
    ({ duration }) => ({ duration: findNumberProblem(duration, MIN_MINUTES) }),
  )

  const formProps = useSaveBar(form, async ({ duration }) => {
    if (duration === null) {
      return
    }
    const saved = await save({ presentationSettings: { presentationSlotDuration: duration } })

    if (saved) {
      onSaved({ presentationSettings: saved.presentationSettings })
      showSimpleSuccess('Length of presentations saved.')
    }
  })

  return (
    <ResearchGroupSettingsCard title='Presentations'>
      <form noValidate {...formProps}>
        <NumberField
          label='Usual length of a presentation in minutes'
          hint='Suggested for every new presentation slot of this group.'
          required
          {...form.field('duration')}
        />
      </form>
    </ResearchGroupSettingsCard>
  )
}

export default PresentationSettingsCard
