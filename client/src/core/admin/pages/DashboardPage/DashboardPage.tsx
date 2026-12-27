import { useState } from 'react'
import { buttonAttributes, EmptyState, SelectButton } from '@tumaet/ui-react'
import { Link } from 'react-router'
import TaskList from '@/core/admin/pages/DashboardPage/components/TaskList/TaskList'
import ApplicationModal from '@/core/application/components/ApplicationModal/ApplicationModal'
import ApplicationsTable from '@/core/application/components/ApplicationsTable/ApplicationsTable'
import ApplicationsProvider from '@/core/application/providers/ApplicationsProvider/ApplicationsProvider'
import type { IApplication } from '@/core/application/requests/responses/application'
import { ApplicationState } from '@/core/application/requests/responses/application'
import { useManagementAccess } from '@/core/hooks/authentication'
import { useLocalStorage } from '@/core/hooks/local-storage'
import { usePageTitle } from '@/core/hooks/theme'
import { PageHeader } from '@/core/ui/PageHeader'
import { Section } from '@/core/ui/Section'
import { Stack } from '@/core/ui/Stack'
import ThesesGanttChart from '@/thesis/components/ThesesGanttChart/ThesesGanttChart'
import ThesesTable from '@/thesis/components/ThesesTable/ThesesTable'
import ThesesProvider from '@/thesis/providers/ThesesProvider/ThesesProvider'
import { ThesisState } from '@/thesis/requests/responses/thesis'

/** Leaves the applications in sight. */
const SHORT_LENGTH = 10

const RUNNING_STATES = [
  ThesisState.PROPOSAL,
  ThesisState.WRITING,
  ThesisState.SUBMITTED,
  ThesisState.ASSESSED,
  ThesisState.GRADED,
]

const DashboardPage = () => {
  usePageTitle('Dashboard')

  const managementAccess = useManagementAccess()

  return (
    <Stack className='tumaet-ui-root'>
      <PageHeader title='Dashboard' />
      <TaskList />
      <ThesesProvider
        hideIfEmpty
        limit={200}
        defaultStates={managementAccess ? RUNNING_STATES : undefined}
        // Staff see what is due first, students their current thesis before the finished ones
        defaultSort={{ column: 'endDate', direction: managementAccess ? 'asc' : 'desc' }}
      >
        {managementAccess ? (
          <SupervisedTheses />
        ) : (
          <Section title='My theses' flush>
            <ThesesTable columns={['title', 'supervisors', 'state', 'deadline']} />
          </Section>
        )}
      </ThesesProvider>
      <ApplicationsProvider
        hideIfEmpty
        limit={10}
        defaultTopics={[]}
        defaultStates={[]}
        emptyComponent={
          !managementAccess && (
            <Section title='My applications'>
              <EmptyState
                variant='plain'
                headingLevel={3}
                title='No applications yet'
                description='Apply for a topic or suggest your own.'
                actions={
                  <Link to='/submit-application' {...buttonAttributes({})}>
                    New application
                  </Link>
                }
              />
            </Section>
          )
        }
      >
        <OwnApplications />
      </ApplicationsProvider>
    </Stack>
  )
}

const SupervisedTheses = () => {
  const [storedView, setView] = useLocalStorage('dashboard_theses_view')
  const view = storedView === 'timeline' ? 'timeline' : 'list'

  return (
    <Section
      title='My theses'
      flush={view === 'list'}
      actions={
        <SelectButton
          aria-label='View'
          size='small'
          items={[
            { value: 'list', label: 'List' },
            { value: 'timeline', label: 'Timeline' },
          ]}
          value={[view]}
          // Clicking the active view would clear the selection
          onValueChange={([next]) => next && setView(next)}
        />
      }
    >
      {view === 'list' ? (
        <ThesesTable
          columns={['title', 'students', 'state', 'deadline']}
          shortLength={SHORT_LENGTH}
        />
      ) : (
        <ThesesGanttChart />
      )}
    </Section>
  )
}

const OwnApplications = () => {
  const [application, setApplication] = useState<IApplication>()

  return (
    <Section title='My applications' flush>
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
    </Section>
  )
}

export default DashboardPage
