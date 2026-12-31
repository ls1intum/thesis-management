import type { Dispatch, SetStateAction } from 'react'
import { useEffect, useState } from 'react'
import { useLoggedInUser, useManagementAccess } from '@/core/hooks/authentication'
import { useHasPresentations } from '@/core/hooks/group-features'
import type { INotificationSetting } from '@/core/hooks/notification'
import { useNotificationForm } from '@/core/hooks/notification'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { Loading } from '@/core/ui/Loading'
import { Section } from '@/core/ui/Section'
import { Stack } from '@/core/ui/Stack'
import { showSimpleError } from '@/core/utils/notification'
import ThesesTable from '@/thesis/components/ThesesTable/ThesesTable'
import ThesesProvider from '@/thesis/providers/ThesesProvider/ThesesProvider'
import { NewTopicsSettings } from './NewTopicsSettings'
import {
  NotificationSelect,
  NotificationSwitch,
  NotificationTableSwitch,
} from './NotificationOption'

const NotificationSettings = () => {
  const user = useLoggedInUser()
  const [settings, setSettings] = useState<INotificationSetting[]>()

  useEffect(() => {
    setSettings(undefined)

    return doRequest<INotificationSetting[]>(
      '/v2/user-info/notifications',
      {
        method: 'GET',
        requiresAuth: true,
      },
      (res) => {
        if (res.ok) {
          setSettings(res.data ?? [])
        } else {
          setSettings([])
          showSimpleError(getApiResponseErrorMessage(res))
        }
      },
    )
  }, [user.userId])

  return settings ? (
    <Stack>
      <NewTopicsSettings />
      <NotificationForm settings={settings} setSettings={setSettings} />
    </Stack>
  ) : (
    <Loading>Loading notifications</Loading>
  )
}

interface INotificationFormProps {
  settings: INotificationSetting[]
  setSettings: Dispatch<SetStateAction<INotificationSetting[] | undefined>>
}

const NotificationForm = ({ settings, setSettings }: INotificationFormProps) => {
  const managementAccess = useManagementAccess()
  const hasPresentations = useHasPresentations()
  const { formProps, notifications } = useNotificationForm(settings, setSettings)

  return (
    <form noValidate {...formProps}>
      <Stack>
        {managementAccess && (
          <Section title='Emails about applications'>
            <Stack>
              <NotificationSelect
                name='new-applications'
                label='New applications'
                hint='Receive a summary email on every new application. Your topics are those that you supervise or examine.'
                options={[
                  { value: 'none', label: 'No topics' },
                  { value: 'supervised', label: 'Only topics I supervise' },
                  { value: 'own', label: 'Only my topics' },
                  { value: 'all', label: 'All topics' },
                ]}
                defaultValue='own'
                notifications={notifications}
              />
              {notifications.getEmail('new-applications', 'own') !== 'none' && (
                <NotificationSwitch
                  name='include-suggested-topics'
                  label='Include suggested topics'
                  hint='Receive emails about applications in your group for topics that students suggested.'
                  notifications={notifications}
                />
              )}
              <NotificationSwitch
                name='application-review-reminder'
                label='Application review reminder'
                hint='Receive a weekly reminder email if you have unreviewed applications.'
                notifications={notifications}
              />
              <NotificationSwitch
                name='automatic-reject-reminder'
                label='Automatic rejection reminder'
                hint='Receive a daily email listing applications to your topics that will be rejected automatically within the next seven days. Only sent in research groups with automatic rejection turned on.'
                notifications={notifications}
              />
            </Stack>
          </Section>
        )}
        <Section title='Emails about theses'>
          <Stack>
            {hasPresentations && (
              <NotificationSwitch
                name='presentation-invitations'
                label='Presentation invitations'
                hint='Get invitations to public thesis presentations when they are scheduled.'
                notifications={notifications}
              />
            )}
            {managementAccess && hasPresentations && (
              <NotificationSwitch
                name='presentation-draft-reminder'
                label='Presentation draft reminder'
                hint='Receive one reminder email if a presentation of a thesis you supervise takes place within the next seven days and is still a draft.'
                notifications={notifications}
              />
            )}
            <NotificationSwitch
              name='thesis-comments'
              label='Thesis comments'
              hint='Receive an email for every comment that is added to a thesis assigned to you.'
              notifications={notifications}
            />
          </Stack>
        </Section>
        <Section title='Emails about single theses' flush>
          <ThesesProvider limit={10}>
            <ThesesTable
              columns={['title', 'students', 'supervisors', 'examiners', 'researchGroup']}
              extraColumns={[
                {
                  key: 'notifications',
                  title: 'Notifications',
                  render: (thesis) => (
                    <NotificationTableSwitch
                      name={`thesis-${thesis.thesisId}`}
                      label={`Notifications about ${thesis.title}`}
                      notifications={notifications}
                    />
                  ),
                },
              ]}
            />
          </ThesesProvider>
        </Section>
      </Stack>
    </form>
  )
}

export default NotificationSettings
