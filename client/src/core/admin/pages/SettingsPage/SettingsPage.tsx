import { Tab, TabIndicator, TabList, TabPanel, TabPanels, Tabs } from '@tumaet/ui-react'
import { useNavigate, useParams } from 'react-router'
import { useAuthenticationContext } from '@/core/hooks/authentication'
import { usePageTitle } from '@/core/hooks/theme'
import { PageHeader } from '@/core/ui/PageHeader'
import { Stack } from '@/core/ui/Stack'
import AccountDeletion from './components/AccountDeletion/AccountDeletion'
import ActiveSessions from './components/ActiveSessions/ActiveSessions'
import DataExport from './components/DataExport/DataExport'
import MyInformation from './components/MyInformation/MyInformation'
import NotificationSettings from './components/NotificationSettings/NotificationSettings'
import PasskeySettings from './components/PasskeySettings/PasskeySettings'
import classes from './SettingsPage.module.css'

/** The value is part of the address. Emails link to `/settings/notifications`. */
const TABS = [
  { value: 'my-information', label: 'My information' },
  { value: 'notifications', label: 'Notification settings' },
  { value: 'account', label: 'Account' },
]

const SettingsPage = () => {
  const { tab } = useParams<{ tab: string }>()
  const navigate = useNavigate()

  const { value, label } = TABS.find((known) => known.value === tab) ?? TABS[0]
  usePageTitle(label)

  return (
    <Stack className='tumaet-ui-root'>
      <PageHeader title='Settings' />
      <Tabs value={value} onValueChange={(next) => void navigate(`/settings/${next}`)}>
        <TabList aria-label='Settings'>
          {TABS.map((entry) => (
            <Tab key={entry.value} value={entry.value}>
              {entry.label}
            </Tab>
          ))}
          <TabIndicator />
        </TabList>
        <TabPanels className={classes.panels}>
          <TabPanel value='my-information'>
            <MyInformation />
          </TabPanel>
          <TabPanel value='notifications'>
            <NotificationSettings />
          </TabPanel>
          <TabPanel value='account'>
            <AccountSettings />
          </TabPanel>
        </TabPanels>
      </Tabs>
    </Stack>
  )
}

const AccountSettings = () => {
  const { isPasskeySupported } = useAuthenticationContext()

  return (
    <Stack className={classes.account}>
      {isPasskeySupported && <PasskeySettings />}
      <ActiveSessions />
      <DataExport />
      <AccountDeletion />
    </Stack>
  )
}

export default SettingsPage
