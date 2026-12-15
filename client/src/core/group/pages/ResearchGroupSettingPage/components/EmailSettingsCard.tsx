import { useEffect, useState } from 'react'
import {
  ActionIcon,
  Button,
  Divider,
  Group,
  SegmentedControl,
  Stack,
  Switch,
  Text,
  TextInput,
  Textarea,
  Tooltip,
} from '@mantine/core'
import { ResearchGroupSettingsCard } from '@/core/group/pages/ResearchGroupSettingPage/components/ResearchGroupSettingsCard'
import { useForm } from '@mantine/form'
import { doRequest } from '@/core/requests/request'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { showSimpleError } from '@/core/utils/notification'
import { showNotification } from '@mantine/notifications'
import { useParams } from 'react-router'
import { Info } from '@phosphor-icons/react'
import type {
  ApplicationDigestInterval,
  IResearchGroupSettings,
  IResearchGroupSettingsApplicationDigest,
  IResearchGroupSettingsEmail,
} from '@/core/group/requests/responses/researchGroupSettings'

interface EmailSettingsCardProps {
  researchgroupEmailSettings?: IResearchGroupSettingsEmail
  setResearchgroupEmailSettings: (data: IResearchGroupSettingsEmail) => void
  applicationDigestSettings?: IResearchGroupSettingsApplicationDigest
  setApplicationDigestSettings?: (data: IResearchGroupSettingsApplicationDigest) => void
}

// The server stores up to this many characters (ResearchGroupSettingsController).
const MAX_SIGNATURE_LENGTH = 1000

const EmailSettingsCard = ({
  researchgroupEmailSettings,
  setResearchgroupEmailSettings,
  applicationDigestSettings,
  setApplicationDigestSettings,
}: EmailSettingsCardProps) => {
  const { researchGroupId } = useParams<{ researchGroupId: string }>()
  const [saving, setSaving] = useState(false)

  const storedDigestEnabled = applicationDigestSettings?.applicationDigestEnabled ?? false
  const storedDigestInterval: ApplicationDigestInterval =
    applicationDigestSettings?.applicationDigestInterval ?? 'DAILY'

  const form = useForm({
    initialValues: {
      applicationNotificationEmail: researchgroupEmailSettings?.applicationNotificationEmail ?? '',
      emailSignature: researchgroupEmailSettings?.emailSignature ?? '',
      applicationDigestEnabled: storedDigestEnabled,
      applicationDigestInterval: storedDigestInterval,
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
      applicationDigestEnabled: storedDigestEnabled,
      applicationDigestInterval: storedDigestInterval,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- form is stable; only re-sync when the server-provided values change
  }, [
    researchgroupEmailSettings?.applicationNotificationEmail,
    researchgroupEmailSettings?.emailSignature,
    storedDigestEnabled,
    storedDigestInterval,
  ])

  const digestChanged =
    storedDigestEnabled !== form.values.applicationDigestEnabled ||
    storedDigestInterval !== form.values.applicationDigestInterval

  const hasChanges =
    (researchgroupEmailSettings?.applicationNotificationEmail ?? '') !==
      form.values.applicationNotificationEmail ||
    (researchgroupEmailSettings?.emailSignature ?? '') !== form.values.emailSignature ||
    digestChanged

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
          // Only sent when changed, so saving the other fields never switches the digest.
          ...(digestChanged && {
            applicationDigestSettings: {
              applicationDigestEnabled: form.values.applicationDigestEnabled,
              applicationDigestInterval: form.values.applicationDigestInterval,
            },
          }),
        },
      },
      (res) => {
        setSaving(false)
        if (res.ok) {
          setResearchgroupEmailSettings(res.data.emailSettings)
          if (res.data.applicationDigestSettings) {
            setApplicationDigestSettings?.(res.data.applicationDigestSettings)
          }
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
          <Group justify='space-between' align='center' wrap='nowrap'>
            <Stack gap={2}>
              <Group gap={6} align='center'>
                <Text size='sm' fw={500}>
                  Send application digest
                </Text>
                <Tooltip
                  label={
                    'Send one summary of all new applications per day or week instead of a ' +
                    'separate email for every application.'
                  }
                  multiline
                  w={300}
                  events={{ hover: true, focus: true, touch: false }}
                >
                  <ActionIcon
                    variant='subtle'
                    color='gray'
                    size='sm'
                    aria-label='Information about the application digest'
                  >
                    <Info size={16} />
                  </ActionIcon>
                </Tooltip>
              </Group>
              <Text size='xs' c='dimmed'>
                When enabled, supervisors and examiners get one email at 8:00 (German time) that
                lists the student name, thesis topic, and a link for each new application, following
                their notification settings. The digest never includes attachments or other personal
                details. Copies to the additional notification address are still sent one by one.
              </Text>
            </Stack>
            <Switch
              aria-label='Send application digest'
              checked={form.values.applicationDigestEnabled}
              onChange={(event) =>
                form.setFieldValue('applicationDigestEnabled', event.currentTarget.checked)
              }
              disabled={saving}
            />
          </Group>
          {form.values.applicationDigestEnabled && (
            <Group ml='1rem' wrap='nowrap'>
              <Divider orientation='vertical' />
              <Stack gap={2} w='100%'>
                <Text size='sm' fw={500}>
                  Digest interval
                </Text>
                <Text size='xs' c='dimmed'>
                  The daily digest is sent every day, the weekly digest every Monday, both at 8:00
                  (German time).
                </Text>
                <SegmentedControl
                  mt={6}
                  w='fit-content'
                  value={form.values.applicationDigestInterval}
                  onChange={(value) =>
                    form.setFieldValue(
                      'applicationDigestInterval',
                      value === 'WEEKLY' ? 'WEEKLY' : 'DAILY',
                    )
                  }
                  data={[
                    { label: 'Daily', value: 'DAILY' },
                    { label: 'Weekly', value: 'WEEKLY' },
                  ]}
                  disabled={saving}
                />
              </Stack>
            </Group>
          )}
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
