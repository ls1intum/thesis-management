import { useCallback, useEffect, useState } from 'react'
import { LockIcon } from '@phosphor-icons/react'
import {
  EmptyState,
  Message,
  Tab,
  TabIndicator,
  TabList,
  TabPanel,
  TabPanels,
  Tabs,
} from '@tumaet/ui-react'
import { useParams, useSearchParams } from 'react-router'
import AIReviewGuidelinesSettingsCard from '@/core/group/pages/ResearchGroupSettingPage/components/AIReviewGuidelinesSettingsCard'
import ApplicationEmailContentSettingsCard from '@/core/group/pages/ResearchGroupSettingPage/components/ApplicationEmailContentSettingsCard'
import ApplicationLimitSettingsCard from '@/core/group/pages/ResearchGroupSettingPage/components/ApplicationLimitSettingsCard'
import AutomaticRejectionSettingsCard from '@/core/group/pages/ResearchGroupSettingPage/components/AutomaticRejectionSettingsCard'
import EmailSettingsCard from '@/core/group/pages/ResearchGroupSettingPage/components/EmailSettingsCard'
import EmailTemplatesOverview from '@/core/group/pages/ResearchGroupSettingPage/components/EmailTemplateSettings/EmailTemplatesOverview'
import GeneralResearchGroupSettings from '@/core/group/pages/ResearchGroupSettingPage/components/GeneralResearchGroupSettings'
import GradingSchemeSettingsCard from '@/core/group/pages/ResearchGroupSettingPage/components/GradingSchemeSettingsCard'
import ResearchGroupMembers from '@/core/group/pages/ResearchGroupSettingPage/components/MemberSettings/ResearchGroupMembers'
import InterviewSettingsCard from '@/core/group/pages/ResearchGroupSettingPage/components/InterviewSettingsCard'
import LogoSettingsCard from '@/core/group/pages/ResearchGroupSettingPage/components/LogoSettingsCard'
import PresentationSettingsCard from '@/core/group/pages/ResearchGroupSettingPage/components/PresentationSettingsCard'
import ProposalSettingsCard from '@/core/group/pages/ResearchGroupSettingPage/components/ProposalSettingsCard'
import ScientificWritingGuideSettingsCard from '@/core/group/pages/ResearchGroupSettingPage/components/ScientificWritingGuideSettingsCard'
import type { IResearchGroup } from '@/core/group/requests/responses/researchGroup'
import type { IResearchGroupSettings } from '@/core/group/requests/responses/researchGroupSettings'
import { useAuthenticationContext, useHasGroupAccess, useUser } from '@/core/hooks/authentication'
import { usePageTitle } from '@/core/hooks/theme'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { Loading } from '@/core/ui/Loading'
import { PageHeader } from '@/core/ui/PageHeader'
import { Stack } from '@/core/ui/Stack'
import uiClasses from '@/core/ui/ui.module.css'
import { showSimpleError } from '@/core/utils/notification'
import classes from './ResearchGroupSettingPage.module.css'

/** Values of `setting` in the address. Without it, the first tab is open. */
const TABS = [
  { value: 'general', label: 'General' },
  { value: 'members', label: 'Members' },
  { value: 'email-templates', label: 'Email' },
]

/** What was loaded, `undefined` while it is loading and `null` when that failed. */
const useLoaded = <Data,>(path: string) => {
  const [data, setData] = useState<Data | null>()

  useEffect(() => {
    setData(undefined)

    return doRequest<Data>(path, { method: 'GET', requiresAuth: true }, (res) => {
      if (res.ok) {
        setData(res.data)
      } else {
        setData(null)
        showSimpleError(getApiResponseErrorMessage(res))
      }
    })
  }, [path])

  return [data, setData] as const
}

const ResearchGroupSettingPage = () => {
  usePageTitle('Research group settings')

  const { researchGroupId = '' } = useParams<{ researchGroupId: string }>()
  const user = useUser()
  const isAdmin = useHasGroupAccess('admin')

  if (user && !isAdmin && user.researchGroupId !== researchGroupId) {
    return (
      <div className={uiClasses.pageState}>
        <EmptyState
          variant='plain'
          icon={<LockIcon />}
          title='You do not have access to this research group'
          description='You can only change the settings of your own group.'
        />
      </div>
    )
  }

  // Unsaved input must not move on to another group
  return <Settings key={researchGroupId} researchGroupId={researchGroupId} />
}

const Settings = ({ researchGroupId }: { researchGroupId: string }) => {
  const [group, setGroup] = useLoaded<IResearchGroup>(`/v2/research-groups/${researchGroupId}`)
  const [settings, setSettings] = useLoaded<IResearchGroupSettings>(
    `/v2/research-group-settings/${researchGroupId}`,
  )

  const { updateResearchGroup } = useAuthenticationContext()

  const [searchParams, setSearchParams] = useSearchParams()
  const setting = searchParams.get('setting')
  const tab = TABS.find(({ value }) => value === setting) ?? TABS[0]

  const openTab = (value: string) =>
    setSearchParams(
      (current) => {
        const params = new URLSearchParams(current)
        if (value === TABS[0].value) {
          params.delete('setting')
        } else {
          params.set('setting', value)
        }
        return params
      },
      { replace: true },
    )

  const onSaved = useCallback(
    (changes: Partial<IResearchGroupSettings>) => {
      setSettings((current) => current && { ...current, ...changes })
      if (changes.featureSettings) {
        // The navigation shows the change at once
        updateResearchGroup(researchGroupId, changes.featureSettings)
      }
    },
    [setSettings, updateResearchGroup, researchGroupId],
  )

  const onLogoSaved = useCallback(
    (logoVersion: string | undefined) =>
      setGroup((current) => current && { ...current, logoVersion }),
    [setGroup],
  )

  if (group === undefined || settings === undefined) {
    return <Loading>Loading research group settings</Loading>
  }

  if (group === null) {
    return (
      <div className={uiClasses.pageState}>
        <EmptyState
          variant='plain'
          title='The research group could not be loaded'
          description='It might not exist anymore. Reload the page to try again.'
        />
      </div>
    )
  }

  const settingsProblem = (
    <Message severity='error'>
      The settings could not be loaded. Reload the page to try again.
    </Message>
  )

  return (
    <Stack className='tumaet-ui-root'>
      <PageHeader title='Research group settings' meta={group.name} />
      <Tabs
        value={tab.value}
        onValueChange={(value) => typeof value === 'string' && openTab(value)}
      >
        <TabList aria-label='Settings'>
          {TABS.map(({ value, label }) => (
            <Tab key={value} value={value}>
              {label}
            </Tab>
          ))}
          <TabIndicator />
        </TabList>
        {/* The panels stay in the page, so that nobody loses what they have not saved yet */}
        <TabPanels className={classes.panels}>
          <TabPanel value='general' keepMounted>
            <Stack>
              <GeneralResearchGroupSettings group={group} onSaved={setGroup} />
              <LogoSettingsCard group={group} onSaved={onLogoSaved} />
              {settings ? (
                <>
                  <ScientificWritingGuideSettingsCard settings={settings} onSaved={onSaved} />
                  <AIReviewGuidelinesSettingsCard />
                  <AutomaticRejectionSettingsCard settings={settings} onSaved={onSaved} />
                  <ApplicationLimitSettingsCard settings={settings} onSaved={onSaved} />
                  <InterviewSettingsCard settings={settings} onSaved={onSaved} />
                  <ProposalSettingsCard settings={settings} onSaved={onSaved} />
                  <PresentationSettingsCard settings={settings} onSaved={onSaved} />
                  <GradingSchemeSettingsCard settings={settings} onSaved={onSaved} />
                </>
              ) : (
                settingsProblem
              )}
            </Stack>
          </TabPanel>
          <TabPanel value='members' keepMounted>
            <ResearchGroupMembers group={group} />
          </TabPanel>
          <TabPanel value='email-templates' keepMounted>
            {settings ? (
              <Stack>
                <EmailSettingsCard settings={settings} onSaved={onSaved} />
                <ApplicationEmailContentSettingsCard settings={settings} onSaved={onSaved} />
                <EmailTemplatesOverview
                  includeApplicationDataInEmail={
                    settings.applicationEmailSettings.includeApplicationDataInEmail
                  }
                  presentationsEnabled={settings.featureSettings?.presentationsEnabled}
                  applicationDigestEnabled={
                    settings.applicationDigestSettings?.applicationDigestEnabled ?? false
                  }
                />
              </Stack>
            ) : (
              settingsProblem
            )}
          </TabPanel>
        </TabPanels>
      </Tabs>
    </Stack>
  )
}

export default ResearchGroupSettingPage
