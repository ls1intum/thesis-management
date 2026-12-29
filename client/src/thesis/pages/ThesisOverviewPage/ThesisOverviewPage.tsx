import { usePageTitle } from '@/core/hooks/theme'
import { PageHeader } from '@/core/ui/PageHeader'
import { Section } from '@/core/ui/Section'
import { Stack } from '@/core/ui/Stack'
import ThesesFilters from '@/thesis/components/ThesesFilters/ThesesFilters'
import ThesesGanttChart from '@/thesis/components/ThesesGanttChart/ThesesGanttChart'
import ThesesProvider from '@/thesis/providers/ThesesProvider/ThesesProvider'
import { ThesisState } from '@/thesis/requests/responses/thesis'

const ThesisOverviewPage = () => {
  usePageTitle('Theses overview')

  return (
    <ThesesProvider
      fetchAll
      defaultStates={[
        ThesisState.PROPOSAL,
        ThesisState.WRITING,
        ThesisState.SUBMITTED,
        ThesisState.ASSESSED,
        ThesisState.GRADED,
      ]}
      limit={200}
    >
      <Stack className='tumaet-ui-root'>
        <PageHeader title='Theses overview' />
        <ThesesFilters />
        <Section>
          <ThesesGanttChart />
        </Section>
      </Stack>
    </ThesesProvider>
  )
}

export default ThesisOverviewPage
