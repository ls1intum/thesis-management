import { Button } from '@tumaet/ui-react'
import groupClasses from '@/core/group/group.module.css'
import type { ISettingsCardProps } from '@/core/group/hooks/useSaveSettings'
import { useSaveSettings } from '@/core/group/hooks/useSaveSettings'
import { useStoredForm } from '@/core/group/hooks/useStoredForm'
import { CheckboxField } from '@/core/ui/CheckboxField'
import { RadioField } from '@/core/ui/RadioField'
import { Stack } from '@/core/ui/Stack'
import { TextareaField } from '@/core/ui/TextareaField'
import { TextField } from '@/core/ui/TextField'
import { showSimpleSuccess } from '@/core/utils/notification'
import { ResearchGroupSettingsCard } from './ResearchGroupSettingsCard'

// The server stores up to this many characters (ResearchGroupSettingsController).
const MAX_SIGNATURE_LENGTH = 1000
const EMAIL_ADDRESS = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const INTERVALS = [
  { value: 'DAILY', label: 'Every day' },
  { value: 'WEEKLY', label: 'Every Monday' },
] as const

const valuesOf = ({
  emailSettings,
  applicationDigestSettings,
}: ISettingsCardProps['settings']) => ({
  notificationEmail: emailSettings.applicationNotificationEmail ?? '',
  signature: emailSettings.emailSignature ?? '',
  digestEnabled: applicationDigestSettings?.applicationDigestEnabled ?? false,
  digestInterval: applicationDigestSettings?.applicationDigestInterval ?? 'DAILY',
})

type EmailValues = ReturnType<typeof valuesOf>

const validate = ({ notificationEmail, signature }: EmailValues) => ({
  notificationEmail:
    notificationEmail.trim() && !EMAIL_ADDRESS.test(notificationEmail.trim())
      ? 'Enter a valid email address.'
      : undefined,
  signature:
    signature.trim().length > MAX_SIGNATURE_LENGTH
      ? `Use at most ${MAX_SIGNATURE_LENGTH} characters.`
      : undefined,
})

const EmailSettingsCard = ({ settings, onSaved }: ISettingsCardProps) => {
  const save = useSaveSettings()
  const stored = valuesOf(settings)
  const form = useStoredForm(stored, validate)

  const submit = async (values: EmailValues) => {
    const digestChanged =
      values.digestEnabled !== stored.digestEnabled ||
      values.digestInterval !== stored.digestInterval

    const saved = await save({
      // The server replaces both together. An empty signature brings back the default.
      emailSettings: {
        applicationNotificationEmail: values.notificationEmail.trim() || null,
        emailSignature: values.signature.trim() || null,
      },
      // Only sent when changed, so saving the other fields never switches the digest.
      ...(digestChanged && {
        applicationDigestSettings: {
          applicationDigestEnabled: values.digestEnabled,
          applicationDigestInterval: values.digestInterval,
        },
      }),
    })

    if (saved) {
      onSaved({
        emailSettings: saved.emailSettings,
        ...(saved.applicationDigestSettings && {
          applicationDigestSettings: saved.applicationDigestSettings,
        }),
      })
      showSimpleSuccess('Email settings saved.')
    }
  }

  const { value: digestEnabled, ...digestField } = form.field('digestEnabled')

  return (
    <ResearchGroupSettingsCard title='Email settings'>
      <form noValidate onSubmit={(event) => void form.onSubmit(submit)(event)}>
        <Stack gap='lg'>
          <TextField
            label='Additional address for new applications'
            type='email'
            placeholder='notifications@example.edu'
            hint='Gets a copy of every email about a new application with all attachments, even if supervisors and examiners have turned theirs off. Leave it empty to send no copies.'
            {...form.field('notificationEmail')}
          />
          <CheckboxField
            label='Send application digest'
            hint='Supervisors and examiners get one email at 8:00 (German time) with the student, the thesis topic and a link for each new application, instead of an email per application. It never contains attachments or other personal details. The additional address still gets one email per application.'
            checked={digestEnabled}
            {...digestField}
          />
          {digestEnabled && (
            <RadioField
              label='Digest interval'
              options={INTERVALS}
              {...form.field('digestInterval')}
            />
          )}
          <TextareaField
            label='Email signature'
            placeholder={'Kind regards,\nChair of Example Studies'}
            hint='Ends every email that is sent for your group, instead of "Regards, The Thesis Management Team." It is plain text; line breaks are kept.'
            {...form.field('signature')}
          />
          <div className={groupClasses.actions}>
            <Button type='submit' disabled={!form.isDirty} loading={form.submitting}>
              Save email settings
            </Button>
          </div>
        </Stack>
      </form>
    </ResearchGroupSettingsCard>
  )
}

export default EmailSettingsCard
