import { WarningCircleIcon } from '@phosphor-icons/react'
import { Message } from '@tumaet/ui-react'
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

const MIN_WEEKS = 2
const DEFAULT_WEEKS = 8

interface IRejectionValues {
  enabled: boolean
  /** `null` while the field is empty. */
  weeks: number | null
}

const AutomaticRejectionSettingsCard = ({ settings, onSaved }: ISettingsCardProps) => {
  const save = useSaveSettings()
  const { automaticRejectEnabled, rejectDuration } = settings.rejectSettings
  // The server sends 0 as long as the group has not chosen a period
  const storedWeeks = rejectDuration >= MIN_WEEKS ? rejectDuration : DEFAULT_WEEKS

  const form = useStoredForm<IRejectionValues>(
    { enabled: automaticRejectEnabled, weeks: storedWeeks },
    (values) => ({
      weeks: values.enabled ? findNumberProblem(values.weeks, MIN_WEEKS) : undefined,
    }),
  )
  const { enabled, weeks } = form.values

  const formProps = useSaveBar(form, async (values) => {
    const saved = await save({
      rejectSettings: {
        automaticRejectEnabled: values.enabled,
        rejectDuration: values.weeks ?? storedWeeks,
      },
    })

    if (saved) {
      onSaved({ rejectSettings: saved.rejectSettings })
      showSimpleSuccess('Automatic rejection saved.')
    }
  })

  return (
    <ResearchGroupSettingsCard title='Automatic rejection'>
      <form noValidate {...formProps}>
        <Stack>
          <SwitchField
            label='Reject old applications automatically'
            hint='Applications that nobody has decided on are rejected after a number of weeks.'
            checked={enabled}
            // The number cannot stay empty while its field is not shown
            onChange={(next) => form.setValues({ enabled: next, weeks: storedWeeks })}
          />
          {enabled && (
            <NumberField
              label='Rejection period in weeks'
              hint='The period starts after the application deadline of the topic. Without a deadline it starts at the intended start date, otherwise when the application was sent. Nobody is rejected earlier than two weeks after applying.'
              required
              {...form.field('weeks')}
            />
          )}
          {/* Stays until it is saved: that is the last chance to read it */}
          {!automaticRejectEnabled && (
            <Message severity='warn' icon={<WarningCircleIcon />}>
              Look through the open applications before you turn this on. From then on, every day at
              9:00, all applications that are older than the rejection period (
              {weeks ?? storedWeeks} weeks) are rejected.
            </Message>
          )}
        </Stack>
      </form>
    </ResearchGroupSettingsCard>
  )
}

export default AutomaticRejectionSettingsCard
