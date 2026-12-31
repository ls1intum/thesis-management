import type { ISettingsCardProps } from '@/core/group/hooks/useSaveSettings'
import { useSaveSettings } from '@/core/group/hooks/useSaveSettings'
import { useStoredForm } from '@/core/group/hooks/useStoredForm'
import { findNumberProblem } from '@/core/group/utils/validation'
import { useSaveBar } from '@/core/hooks/save-bar'
import { NumberField } from '@/core/ui/NumberField'
import { Stack } from '@/core/ui/Stack'
import { SwitchField } from '@/core/ui/SwitchField'
import { showSimpleSuccess } from '@/core/utils/notification'
import { ResearchGroupSettingsCard } from './ResearchGroupSettingsCard'

const MIN_MINUTES = 2

/** Whether the group uses presentations, and how long they usually are. */
const PresentationSettingsCard = ({ settings, onSaved }: ISettingsCardProps) => {
  const save = useSaveSettings()

  const form = useStoredForm<{ enabled: boolean; duration: number | null }>(
    {
      enabled: settings.featureSettings?.presentationsEnabled ?? true,
      duration: settings.presentationSettings.presentationSlotDuration,
    },
    // Nobody can correct the length while it is hidden
    ({ enabled, duration }) => ({
      duration: enabled ? findNumberProblem(duration, MIN_MINUTES) : undefined,
    }),
  )
  const { value: enabled, onChange: setEnabled } = form.field('enabled')
  const lengthField = form.field('duration')

  const formProps = useSaveBar(form, async ({ enabled: presentationsEnabled, duration }) => {
    const saved = await save({
      featureSettings: { presentationsEnabled },
      ...(presentationsEnabled &&
        duration !== null && { presentationSettings: { presentationSlotDuration: duration } }),
    })

    if (saved) {
      onSaved({
        featureSettings: saved.featureSettings,
        presentationSettings: saved.presentationSettings,
      })
      showSimpleSuccess('Presentations saved.')
    }
  })

  return (
    <ResearchGroupSettingsCard title='Presentations'>
      <form noValidate {...formProps}>
        <Stack>
          <SwitchField
            label='The group uses presentations'
            hint='Turn this off if your group does not plan presentations here: they are then hidden for its theses, members and students, and students do not have to upload a presentation file. Nothing is deleted.'
            checked={enabled}
            onChange={(isOn) => {
              setEnabled(isOn)
              if (!isOn) {
                // The length is hidden now and is not saved
                lengthField.onChange(settings.presentationSettings.presentationSlotDuration)
              }
            }}
          />
          {enabled && (
            <NumberField
              label='Usual length of a presentation in minutes'
              hint='Suggested for every new presentation slot of this group.'
              required
              {...lengthField}
            />
          )}
        </Stack>
      </form>
    </ResearchGroupSettingsCard>
  )
}

export default PresentationSettingsCard
