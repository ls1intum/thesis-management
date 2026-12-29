import { Tab, TabIndicator, TabList, TabPanel, TabPanels, Tabs } from '@tumaet/ui-react'
import { usePageTitle } from '@/core/hooks/theme'
import { useOrganization } from '@/core/organization/hooks/useOrganization'
import SchoolsTab from '@/core/organization/pages/OrganizationPage/components/SchoolsTab'
import StudyProgramsTab from '@/core/organization/pages/OrganizationPage/components/StudyProgramsTab'
import { Loading } from '@/core/ui/Loading'
import { PageHeader } from '@/core/ui/PageHeader'
import { Section } from '@/core/ui/Section'
import { Stack } from '@/core/ui/Stack'
import classes from './OrganizationPage.module.css'

const OrganizationPage = () => {
  usePageTitle('Organization')

  const { schools, studyPrograms, isLoading, reload } = useOrganization()
  const isEmpty = schools.length === 0 && studyPrograms.length === 0

  return (
    <Stack className='tumaet-ui-root'>
      <PageHeader title='Organization' />
      {isLoading && isEmpty ? (
        <Section>
          <Loading>Loading the organization</Loading>
        </Section>
      ) : (
        <Tabs defaultValue='schools'>
          <TabList aria-label='Organization'>
            <Tab value='schools'>Schools</Tab>
            <Tab value='study-programs'>Study programs</Tab>
            <TabIndicator />
          </TabList>
          <TabPanels className={classes.panels}>
            <TabPanel value='schools'>
              <SchoolsTab schools={schools} onChanged={reload} />
            </TabPanel>
            <TabPanel value='study-programs'>
              <StudyProgramsTab
                studyPrograms={studyPrograms}
                schools={schools}
                onChanged={reload}
              />
            </TabPanel>
          </TabPanels>
        </Tabs>
      )}
    </Stack>
  )
}

export default OrganizationPage
