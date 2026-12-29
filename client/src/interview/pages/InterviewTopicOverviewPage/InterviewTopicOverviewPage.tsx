import { useCallback, useEffect, useState } from 'react'
import { Message } from '@tumaet/ui-react'
import { useParams } from 'react-router'
import PageLoader from '@/core/components/PageLoader/PageLoader'
import { usePageTitle } from '@/core/hooks/theme'
import { doRequest } from '@/core/requests/request'
import { PageHeader } from '@/core/ui/PageHeader'
import { Stack } from '@/core/ui/Stack'
import { InterviewSlots } from '@/interview/pages/InterviewTopicOverviewPage/components/InterviewSlots'
import IntervieweesList from '@/interview/pages/InterviewTopicOverviewPage/components/IntervieweesList'
import InterviewProcessProvider from '@/interview/providers/InterviewProcessProvider/InterviewProcessProvider'
import type { IInterviewProcess } from '@/interview/requests/responses/interview'

const InterviewTopicOverviewPage = () => {
  usePageTitle('Interview management')

  const { processId } = useParams<{ processId: string }>()
  // `null` if it could not be loaded. The slots and interviewees report what is wrong.
  const [process, setProcess] = useState<IInterviewProcess | null>()

  const loadProcess = useCallback(
    () =>
      doRequest<IInterviewProcess>(
        `/v2/interview-process/${processId}`,
        { method: 'GET', requiresAuth: true },
        (res) => setProcess(res.ok ? res.data : null),
      ),
    [processId],
  )

  useEffect(() => {
    setProcess(undefined)
    return loadProcess()
  }, [loadProcess])

  if (process === undefined) {
    return <PageLoader />
  }

  const isCompleted = process?.completed ?? false

  return (
    <Stack className='tumaet-ui-root'>
      <PageHeader title='Interview management' meta={process?.topicTitle} />
      {isCompleted && (
        <Message severity='info'>
          This interview process is completed. Slots and interviewees cannot be added any more.
        </Message>
      )}
      <InterviewProcessProvider>
        <InterviewSlots disabled={isCompleted} />
        {/* Accepting somebody can close the topic, which completes the process */}
        <IntervieweesList disabled={isCompleted} onDecided={loadProcess} />
      </InterviewProcessProvider>
    </Stack>
  )
}

export default InterviewTopicOverviewPage
