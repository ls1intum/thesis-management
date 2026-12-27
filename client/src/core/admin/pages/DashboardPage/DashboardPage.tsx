import { useState } from 'react'
import { usePageTitle } from '@/core/hooks/theme'
import ApplicationsTable from '@/core/application/components/ApplicationsTable/ApplicationsTable'
import ThesesTable from '@/thesis/components/ThesesTable/ThesesTable'
import ApplicationsProvider from '@/core/application/providers/ApplicationsProvider/ApplicationsProvider'
import ThesesProvider from '@/thesis/providers/ThesesProvider/ThesesProvider'
import { buttonAttributes } from '@tumaet/ui-react'
import { Button, Center, Stack, Title } from '@mantine/core'
import type { IApplication } from '@/core/application/requests/responses/application'
import { ApplicationState } from '@/core/application/requests/responses/application'
import ThesesGanttChart from '@/thesis/components/ThesesGanttChart/ThesesGanttChart'
import { useManagementAccess } from '@/core/hooks/authentication'
import { Link } from 'react-router'
import ApplicationModal from '@/core/application/components/ApplicationModal/ApplicationModal'
import MyTasksSection from '@/core/admin/pages/DashboardPage/components/MyTasksSection/MyTasksSection'
import { ThesisState } from '@/thesis/requests/responses/thesis'

const DashboardPage = () => {
  usePageTitle('Dashboard')

  const [application, setApplication] = useState<IApplication>()

  const managementAccess = useManagementAccess()

  return (
    <Stack gap='md'>
      <Title order={1}>Dashboard</Title>
      <MyTasksSection />
      <ThesesProvider
        hideIfEmpty
        defaultStates={
          managementAccess
            ? [
                ThesisState.PROPOSAL,
                ThesisState.WRITING,
                ThesisState.SUBMITTED,
                ThesisState.ASSESSED,
                ThesisState.GRADED,
              ]
            : undefined
        }
        limit={200}
      >
        <Stack gap='xs'>
          <Title order={2}>My Theses</Title>
          {managementAccess ? <ThesesGanttChart /> : <ThesesTable />}
        </Stack>
      </ThesesProvider>
      <ApplicationsProvider
        hideIfEmpty={true}
        limit={10}
        defaultTopics={[]}
        defaultStates={[]}
        emptyComponent={
          !managementAccess ? (
            <Stack>
              <Title order={2} mb='sm'>
                My Applications
              </Title>
              <Center>
                <Button mb='md' component={Link} to='/applications/thesis'>
                  New Application
                </Button>
              </Center>
            </Stack>
          ) : undefined
        }
      >
        <Stack gap='xs'>
          <Title order={2}>My Applications</Title>
          <ApplicationsTable
            onOpen={setApplication}
            columns={['title', 'state', 'researchGroup', 'type', 'reviewed', 'created']}
            renderActions={(row) =>
              row.state === ApplicationState.NOT_ASSESSED && (
                <Link
                  to={`/edit-application/${row.applicationId}`}
                  aria-label={`Edit the application for ${row.thesisTitle ?? row.topic?.title}`}
                  {...buttonAttributes({ size: 'small', variant: 'outlined' })}
                >
                  Edit
                </Link>
              )
            }
          />
          <ApplicationModal
            application={application}
            onClose={() => setApplication(undefined)}
            allowReviews={false}
            allowEdit={true}
          />
        </Stack>
      </ApplicationsProvider>
    </Stack>
  )
}

export default DashboardPage
