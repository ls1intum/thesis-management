import { useEffect, useState } from 'react'
import { Button } from '@tumaet/ui-react'
import { useHasInterviews } from '@/core/hooks/group-features'
import { usePageTitle } from '@/core/hooks/theme'
import { PageHeader } from '@/core/ui/PageHeader'
import { Stack } from '@/core/ui/Stack'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import type { PaginationResponse } from '@/core/requests/responses/pagination'
import { showSimpleError } from '@/core/utils/notification'
import type {
  IInterviewProcess,
  IUpcomingInterview,
} from '@/interview/requests/responses/interview'
import { CreateInterviewProcess } from './components/CreateInterviewProcess'
import { InterviewProcessList } from './components/InterviewProcessList'
import { UpcomingInterviews } from './components/UpcomingInterviews'
import classes from './InterviewOverviewPage.module.css'

const PAGE_SIZE = 20

const InterviewOverviewPage = () => {
  usePageTitle('Interviews')

  // Interviews that were already running can still be completed, but there are no new ones
  const hasInterviews = useHasInterviews()

  const [page, setPage] = useState(0)
  const [processes, setProcesses] = useState<PaginationResponse<IInterviewProcess> | 'failed'>()
  const [isLoading, setIsLoading] = useState(true)
  const [createdProcesses, setCreatedProcesses] = useState(0)

  const [upcoming, setUpcoming] = useState<IUpcomingInterview[] | 'failed'>()

  const [createOpened, setCreateOpened] = useState(false)

  useEffect(() => {
    setIsLoading(true)
    return doRequest<PaginationResponse<IInterviewProcess>>(
      '/v2/interview-process',
      { method: 'GET', requiresAuth: true, params: { page, limit: PAGE_SIZE } },
      (response) => {
        if (response.ok) {
          setProcesses(response.data)
        } else {
          setProcesses('failed')
          showSimpleError(getApiResponseErrorMessage(response))
        }
        setIsLoading(false)
      },
    )
    // A new process changes the list
  }, [page, createdProcesses])

  useEffect(
    () =>
      doRequest<IUpcomingInterview[]>(
        '/v2/interview-process/upcoming-interviews',
        { method: 'GET', requiresAuth: true },
        (response) => {
          if (response.ok) {
            setUpcoming(response.data ?? [])
          } else {
            setUpcoming('failed')
            showSimpleError(getApiResponseErrorMessage(response))
          }
        },
      ),
    [],
  )

  return (
    <>
      <Stack className='tumaet-ui-root'>
        <PageHeader
          title='Interviews'
          actions={
            hasInterviews && (
              <Button size='small' onClick={() => setCreateOpened(true)}>
                New interview process
              </Button>
            )
          }
        />
        <div className={classes.columns}>
          <InterviewProcessList
            processes={processes}
            isLoading={isLoading}
            page={page}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
          />
          <UpcomingInterviews interviews={upcoming} />
        </div>
      </Stack>
      <CreateInterviewProcess
        opened={createOpened}
        onClose={() => setCreateOpened(false)}
        onCreated={() => setCreatedProcesses((count) => count + 1)}
      />
    </>
  )
}

export default InterviewOverviewPage
