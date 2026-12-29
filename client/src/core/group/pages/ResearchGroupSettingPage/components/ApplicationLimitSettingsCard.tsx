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

interface ILimitValues {
  enabled: boolean
  /** `null` while the field is empty. */
  maximum: number | null
}

/** Limit on the open applications a student can have in the group. */
const ApplicationLimitSettingsCard = ({ settings, onSaved }: ISettingsCardProps) => {
  const save = useSaveSettings()
  const { applicationLimitEnabled, maxOpenApplications } = settings.applicationLimitSettings

  const form = useStoredForm<ILimitValues>(
    { enabled: applicationLimitEnabled, maximum: maxOpenApplications },
    (values) => ({
      maximum: values.enabled ? findNumberProblem(values.maximum, 1) : undefined,
    }),
  )
  const { enabled } = form.values

  const formProps = useSaveBar(form, async (values) => {
    const saved = await save({
      applicationLimitSettings: {
        applicationLimitEnabled: values.enabled,
        maxOpenApplications: values.maximum ?? maxOpenApplications,
      },
    })

    if (saved) {
      onSaved({ applicationLimitSettings: saved.applicationLimitSettings })
      showSimpleSuccess('Application limit saved.')
    }
  })

  return (
    <ResearchGroupSettingsCard title='Application limit'>
      <form noValidate {...formProps}>
        <Stack>
          <SwitchField
            label='Limit open applications per student'
            hint='Students can only have a certain number of open applications in this research group at the same time, including suggested topics. They see the limit before they apply.'
            checked={enabled}
            // The number cannot stay empty while its field is not shown
            onChange={(next) => form.setValues({ enabled: next, maximum: maxOpenApplications })}
          />
          {enabled && (
            <NumberField
              label='Maximum open applications per student'
              hint='Applications count as open until they are accepted or rejected, also during interviews. A lower maximum does not change existing applications.'
              required
              {...form.field('maximum')}
            />
          )}
        </Stack>
      </form>
    </ResearchGroupSettingsCard>
  )
}

export default ApplicationLimitSettingsCard
