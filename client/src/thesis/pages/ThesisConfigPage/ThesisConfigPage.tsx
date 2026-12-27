import { useEffect } from 'react'
import { Message } from '@tumaet/ui-react'
import { useNavigate, useParams } from 'react-router'
import { usePageTitle } from '@/core/hooks/theme'
import { Loading } from '@/core/ui/Loading'
import { PageHeader } from '@/core/ui/PageHeader'
import { Stack } from '@/core/ui/Stack'
import ThesisConfigSection from '@/thesis/pages/ThesisPage/components/ThesisConfigSection/ThesisConfigSection'
import BackLink from '@/thesis/pages/ThesisPage/components/ThesisHeader/BackLink'
import ThesisProvider from '@/thesis/providers/ThesisProvider/ThesisProvider'
import { useLoadedThesisContext } from '@/thesis/providers/ThesisProvider/hooks'

const ThesisConfigPageContent = () => {
  const { thesis, access } = useLoadedThesisContext()
  const navigate = useNavigate()

  usePageTitle(`Configuration – ${thesis.title}`)

  useEffect(() => {
    if (!access.supervisor) {
      void navigate(`/theses/${thesis.thesisId}`, { replace: true })
    }
  }, [access.supervisor, navigate, thesis.thesisId])

  if (!access.supervisor) {
    return <Loading>Opening the thesis</Loading>
  }

  return (
    <Stack className='tumaet-ui-root'>
      <Stack gap='sm'>
        <BackLink to={`/theses/${thesis.thesisId}`}>Back to the thesis</BackLink>
        <PageHeader title='Configuration' meta={thesis.title} />
      </Stack>
      {thesis.anonymizedAt && (
        <Message severity='warn'>
          This thesis is anonymized, so it cannot be changed any more.
        </Message>
      )}
      <ThesisConfigSection />
    </Stack>
  )
}

const ThesisConfigPage = () => {
  const { thesisId } = useParams<{ thesisId: string }>()

  usePageTitle('Configuration')

  return (
    <ThesisProvider thesisId={thesisId} requireLoadedThesis>
      <ThesisConfigPageContent />
    </ThesisProvider>
  )
}

export default ThesisConfigPage
