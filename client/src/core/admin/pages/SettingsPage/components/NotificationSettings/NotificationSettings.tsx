import { useEffect, useState } from 'react'
import { useLoggedInUser, useManagementAccess } from '@/core/hooks/authentication'
import type { INotificationSetting } from '@/core/hooks/notification'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { Loading } from '@/core/ui/Loading'
import { Section } from '@/core/ui/Section'
import { Stack } from '@/core/ui/Stack'
import { showSimpleError } from '@/core/utils/notification'
import ThesesTable from '@/thesis/components/ThesesTable/ThesesTable'
import ThesesProvider from '@/thesis/providers/ThesesProvider/ThesesProvider'
import {
  NotificationSelect,
  NotificationSwitch,
  NotificationTableSwitch,
} from './NotificationOption'

const NotificationSettings = () => {
  const user = useLoggedInUser()
  const managementAccess = useManagementAccess()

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

  if (!settings) {
    return <Loading>Loading notifications</Loading>
  }

  const stored = { settings, setSettings }

  return (
    <Stack>
      {managementAccess && (
        <Section title='Emails about applications'>
          <Stack>
            <NotificationSelect
              name='new-applications'
              label='New applications'
              hint='Receive a summary email on every new application.'
              options={[
                { value: 'none', label: 'No topics' },
                { value: 'own', label: 'Only my topics' },
                { value: 'all', label: 'All topics' },
              ]}
              defaultValue='own'
              stored={stored}
            />
            {settings.find(({ name }) => name === 'new-applications')?.email !== 'none' && (
              <NotificationSwitch
                name='include-suggested-topics'
                label='Include suggested topics'
                hint='Receive emails about applications in your group for topics that students suggested.'
                stored={stored}
              />
            )}
            <NotificationSwitch
              name='application-review-reminder'
              label='Application review reminder'
              hint='Receive a weekly reminder email if you have unreviewed applications.'
              stored={stored}
            />
            <NotificationSwitch
              name='automatic-reject-reminder'
              label='Automatic rejection reminder'
              hint='Receive a daily email listing applications to your topics that will be rejected automatically within the next seven days. Only sent in research groups with automatic rejection turned on.'
              stored={stored}
            />
          </Stack>
        </Section>
      )}
      <Section title='Emails about theses'>
        <Stack>
          <NotificationSwitch
            name='presentation-invitations'
            label='Presentation invitations'
            hint='Get invitations to public thesis presentations when they are scheduled.'
            stored={stored}
          />
          <NotificationSwitch
            name='thesis-comments'
            label='Thesis comments'
            hint='Receive an email for every comment that is added to a thesis assigned to you.'
            stored={stored}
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
                    stored={stored}
                  />
                ),
              },
            ]}
          />
        </ThesesProvider>
      </Section>
    </Stack>
  )
}

export default NotificationSettings
