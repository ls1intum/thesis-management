import { PublicText } from '@/core/components/PublicText/PublicText'
import { usePageTitle } from '@/core/hooks/theme'
import { PageHeader } from '@/core/ui/PageHeader'
import { Stack } from '@/core/ui/Stack'

const ImprintPage = () => {
  usePageTitle('Imprint')

  return (
    <Stack gap='md'>
      <PageHeader title='Imprint' />
      <PublicText file='/imprint.html' />
    </Stack>
  )
}

export default ImprintPage
