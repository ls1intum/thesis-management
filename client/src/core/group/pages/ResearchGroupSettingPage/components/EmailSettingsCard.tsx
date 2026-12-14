import { useEffect, useState } from 'react'
import { Button, Group, Stack, TextInput, Textarea } from '@mantine/core'
import { ResearchGroupSettingsCard } from '@/core/group/pages/ResearchGroupSettingPage/components/ResearchGroupSettingsCard'
import { useForm } from '@mantine/form'
import { doRequest } from '@/core/requests/request'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { showSimpleError } from '@/core/utils/notification'
import { showNotification } from '@mantine/notifications'
import { useParams } from 'react-router'
import type {
  IResearchGroupSettings,
  IResearchGroupSettingsEmail,
} from '@/core/group/requests/responses/researchGroupSettings'

interface EmailSettingsCardProps {
  researchgroupEmailSettings?: IResearchGroupSettingsEmail
  setResearchgroupEmailSettings: (data: IResearchGroupSettingsEmail) => void
}

// The server stores up to this many characters (ResearchGroupSettingsController).
const MAX_SIGNATURE_LENGTH = 1000

const EmailSettingsCard = ({
  researchgroupEmailSettings,
  setResearchgroupEmailSettings,
}: EmailSettingsCardProps) => {
  const { researchGroupId } = useParams<{ researchGroupId: string }>()
  const [saving, setSaving] = useState(false)

  const form = useForm({
    initialValues: {
      applicationNotificationEmail: researchgroupEmailSettings?.applicationNotificationEmail ?? '',
      emailSignature: researchgroupEmailSettings?.emailSignature ?? '',
    },
    validateInputOnChange: true,
    validate: {
      applicationNotificationEmail: (value) => {
        const trimmed = value.trim()
        if (!trimmed) return null
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed) ? null : 'Enter a valid email address'
      },
      emailSignature: (value) =>
        value.trim().length > MAX_SIGNATURE_LENGTH
          ? `Keep the signature under ${MAX_SIGNATURE_LENGTH} characters`
          : null,
    },
  })

  useEffect(() => {
    form.setValues({
      applicationNotificationEmail: researchgroupEmailSettings?.applicationNotificationEmail ?? '',
      emailSignature: researchgroupEmailSettings?.emailSignature ?? '',
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- form is stable; only re-sync when the server-provided values change
  }, [
    researchgroupEmailSettings?.applicationNotificationEmail,
    researchgroupEmailSettings?.emailSignature,
  ])

  const hasChanges =
    (researchgroupEmailSettings?.applicationNotificationEmail ?? '') !==
      form.values.applicationNotificationEmail ||
    (researchgroupEmailSettings?.emailSignature ?? '') !== form.values.emailSignature

  const updateEmailSettings = () => {
    setSaving(true)
    doRequest<IResearchGroupSettings>(
      `/v2/research-group-settings/${researchGroupId}`,
      {
        method: 'POST',
        requiresAuth: true,
        data: {
          emailSettings: {
            applicationNotificationEmail: form.values.applicationNotificationEmail.trim() || null,
            // The server replaces emailSettings as a unit; an empty signature restores the default.
            emailSignature: form.values.emailSignature.trim() || null,
          },
        },
      },
      (res) => {
        setSaving(false)
        if (res.ok) {
          setResearchgroupEmailSettings(res.data.emailSettings)
          showNotification({
            title: 'Success',
            message: 'Email settings updated successfully.',
            color: 'green',
          })
        } else {
          showSimpleError(getApiResponseErrorMessage(res))
        }
      },
    )
  }

  return (
    <ResearchGroupSettingsCard title='Email Settings' subtle='Manage additional email settings.'>
      <form onSubmit={form.onSubmit(updateEmailSettings)}>
        <Stack>
          <TextInput
            label='Additional application notification email (optional)'
            description={
              'Send a copy of every new application notification (with attachments) to an additional address, ' +
              'even if supervisors or examiners muted their alerts. Leave empty to turn this off.'
            }
            placeholder='notifications@example.edu'
            value={form.values.applicationNotificationEmail}
            onChange={(event) =>
              form.setFieldValue('applicationNotificationEmail', event.currentTarget.value)
            }
            error={form.errors.applicationNotificationEmail}
            disabled={saving}
          />
          <Textarea
            label='Email signature (optional)'
            description={
              'Ends every email sent for your research group, instead of "Regards, The Thesis Management Team." ' +
              'Plain text; line breaks are kept. Leave empty to use the default.'
            }
            placeholder={'Kind regards,\nChair of Example Studies'}
            autosize
            minRows={3}
            maxRows={8}
            value={form.values.emailSignature}
            onChange={(event) => form.setFieldValue('emailSignature', event.currentTarget.value)}
            error={form.errors.emailSignature}
            disabled={saving}
          />
          <Group justify='flex-end'>
            <Button
              type='submit'
              loading={saving}
              disabled={!hasChanges || Object.keys(form.errors).length > 0}
            >
              Save
            </Button>
          </Group>
        </Stack>
      </form>
    </ResearchGroupSettingsCard>
  )
}

export default EmailSettingsCard
