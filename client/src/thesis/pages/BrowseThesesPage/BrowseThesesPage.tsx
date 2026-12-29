import { useState } from 'react'
import { Button } from '@tumaet/ui-react'
import { useManagementAccess } from '@/core/hooks/authentication'
import { usePageTitle } from '@/core/hooks/theme'
import { PageHeader } from '@/core/ui/PageHeader'
import { Section } from '@/core/ui/Section'
import { Stack } from '@/core/ui/Stack'
import ThesesFilters from '@/thesis/components/ThesesFilters/ThesesFilters'
import ThesesTable from '@/thesis/components/ThesesTable/ThesesTable'
import CreateThesisModal from '@/thesis/pages/BrowseThesesPage/components/CreateThesisModal/CreateThesisModal'
import ThesesProvider from '@/thesis/providers/ThesesProvider/ThesesProvider'

const BrowseThesesPage = () => {
  usePageTitle('Browse theses')

  const [isCreating, setIsCreating] = useState(false)
  const managementAccess = useManagementAccess()

  return (
    <ThesesProvider fetchAll limit={20}>
      <Stack className='tumaet-ui-root'>
        <PageHeader
          title='Browse theses'
          actions={
            managementAccess && (
              <Button size='small' onClick={() => setIsCreating(true)}>
                Create thesis
              </Button>
            )
          }
        />
        <ThesesFilters />
        <Section flush>
          <ThesesTable
            columns={[
              'title',
              'students',
              'supervisors',
              'researchGroup',
              'state',
              'start',
              'deadline',
            ]}
          />
        </Section>
      </Stack>
      <CreateThesisModal opened={isCreating} onClose={() => setIsCreating(false)} />
    </ThesesProvider>
  )
}

export default BrowseThesesPage
