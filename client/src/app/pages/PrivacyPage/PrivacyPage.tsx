import { Link } from 'react-router'
import { PublicText } from '@/core/components/PublicText/PublicText'
import { useAuthenticationContext } from '@/core/hooks/authentication'
import { usePageTitle } from '@/core/hooks/theme'
import { PageHeader } from '@/core/ui/PageHeader'
import { Prose } from '@/core/ui/Prose'
import { Stack } from '@/core/ui/Stack'

const PrivacyPage = () => {
  usePageTitle('Privacy')

  const auth = useAuthenticationContext()

  return (
    <Stack gap='md'>
      <PageHeader title='Privacy' />
      <PublicText file='/privacy.html' />
      {auth.isAuthenticated && (
        <Prose>
          <h2>Your data</h2>
          <p>
            You can request an export of your profile, applications, theses, and uploaded files.{' '}
            <Link to='/data-export'>Go to data export</Link>
          </p>
        </Prose>
      )}
    </Stack>
  )
}

export default PrivacyPage
