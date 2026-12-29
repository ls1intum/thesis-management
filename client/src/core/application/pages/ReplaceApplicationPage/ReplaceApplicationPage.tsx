import { useEffect, useState } from 'react'
import { useParams } from 'react-router'
import NotFound from '@/core/components/NotFound/NotFound'
import PageLoader from '@/core/components/PageLoader/PageLoader'
import type { IApplication } from '@/core/application/requests/responses/application'
import { usePageTitle } from '@/core/hooks/theme'
import { doRequest } from '@/core/requests/request'
import { ApplicationSteps } from './components/ApplicationSteps/ApplicationSteps'

const ReplaceApplicationPage = () => {
  const { topicId, applicationId } = useParams<{ topicId: string; applicationId: string }>()

  usePageTitle(applicationId ? 'Edit application' : 'Submit application')

  return applicationId ? (
    <EditApplication key={applicationId} applicationId={applicationId} />
  ) : (
    <ApplicationSteps topicId={topicId} />
  )
}

const EditApplication = ({ applicationId }: { applicationId: string }) => {
  /** `false` if it could not be loaded. */
  const [application, setApplication] = useState<IApplication | false>()

  useEffect(
    () =>
      doRequest<IApplication>(
        `/v2/applications/${applicationId}`,
        { method: 'GET', requiresAuth: true },
        (response) => setApplication(response.ok ? response.data : false),
      ),
    [applicationId],
  )

  if (application === false) {
    return <NotFound />
  }

  return application ? <ApplicationSteps application={application} /> : <PageLoader />
}

export default ReplaceApplicationPage
