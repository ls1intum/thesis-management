import { useCallback, useEffect, useState } from 'react'
import { Button, EmptyState } from '@tumaet/ui-react'
import { useParams } from 'react-router'
import PageLoader from '@/core/components/PageLoader/PageLoader'
import { useAuthenticationContext, useUser } from '@/core/hooks/authentication'
import { usePageTitle } from '@/core/hooks/theme'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import type { ITopic } from '@/core/topic/requests/responses/topic'
import { PageHeader } from '@/core/ui/PageHeader'
import { Section } from '@/core/ui/Section'
import { Stack } from '@/core/ui/Stack'
import { showSimpleError, showSimpleSuccess } from '@/core/utils/notification'
import InterviewProcessProvider from '@/interview/providers/InterviewProcessProvider/InterviewProcessProvider'
import type { IInterviewSlot } from '@/interview/requests/responses/interview'
import { BookedInterview } from './components/BookedInterview'
import { SlotChoice } from './components/SlotChoice'
import classes from './InterviewBookingPage.module.css'

type Booking =
  | { state: 'loading' | 'completed' | 'open' }
  | { state: 'booked'; slot: IInterviewSlot }
  | { state: 'failed'; problem: string }

const withDates = (slot: IInterviewSlot): IInterviewSlot => ({
  ...slot,
  startDate: new Date(slot.startDate),
  endDate: new Date(slot.endDate),
})

const findBooking = async (processId: string): Promise<Booking> => {
  const options = { method: 'GET', requiresAuth: true } as const

  const completed = await doRequest<boolean>(
    `/v2/interview-process/${processId}/completed`,
    options,
  )
  if (!completed.ok) {
    return { state: 'failed', problem: getApiResponseErrorMessage(completed) }
  }
  if (completed.data) {
    return { state: 'completed' }
  }

  const booking = await doRequest<IInterviewSlot | undefined>(
    `/v2/interview-process/${processId}/my-booking`,
    options,
  )
  if (booking.ok) {
    return booking.data ? { state: 'booked', slot: withDates(booking.data) } : { state: 'open' }
  }
  // The server answers with "not found" as long as nothing is booked
  return booking.status === 404
    ? { state: 'open' }
    : { state: 'failed', problem: getApiResponseErrorMessage(booking) }
}

/** Opened from the invitation email, mostly on phones. */
const InterviewBookingPage = () => {
  usePageTitle('Book your interview')

  const { processId } = useParams<{ processId: string }>()

  const user = useUser()
  const auth = useAuthenticationContext()

  useEffect(() => {
    if (!auth.isAuthenticated) {
      void auth.login()

      const interval = setInterval(() => {
        void auth.login()
      }, 1000)

      return () => clearInterval(interval)
    }
    return undefined
    // eslint-disable-next-line react-hooks/exhaustive-deps -- auth context is recreated each render; retriggering on identity would loop the login interval
  }, [auth.isAuthenticated])

  // The requests need the application session, which the authentication provider establishes during its startup.
  // `isReady` marks the end of that startup: requests sent earlier would fail.
  const canLoad = auth.isReady && auth.isAuthenticated

  const [topic, setTopic] = useState<ITopic>()
  const [booking, setBooking] = useState<Booking>({ state: 'loading' })
  const [attempts, setAttempts] = useState(1)

  useEffect(() => {
    if (!processId || !canLoad) {
      return undefined
    }

    let isCurrent = true
    setBooking({ state: 'loading' })
    void findBooking(processId).then((next) => isCurrent && setBooking(next))
    return () => {
      isCurrent = false
    }
  }, [processId, canLoad, attempts])

  useEffect(() => {
    if (!processId || !canLoad) {
      return undefined
    }

    return doRequest<ITopic>(
      `/v2/interview-process/${processId}/topic`,
      { method: 'GET', requiresAuth: true },
      (response) => {
        if (response.ok) {
          setTopic(response.data)
        } else {
          showSimpleError(getApiResponseErrorMessage(response))
        }
      },
    )
  }, [processId, canLoad, attempts])

  const book = useCallback(
    async ({ slotId }: IInterviewSlot) => {
      const response = await doRequest<IInterviewSlot>(
        `/v2/interview-process/${processId}/slot/${slotId}/book`,
        { method: 'PUT', requiresAuth: true, data: { intervieweeUserId: user?.userId } },
      )

      if (response.ok) {
        showSimpleSuccess('Interview booked')
        setBooking({ state: 'booked', slot: withDates(response.data) })
      } else {
        showSimpleError(getApiResponseErrorMessage(response))
      }
      return response.ok
    },
    [processId, user?.userId],
  )

  if (booking.state === 'loading' || !user) {
    return <PageLoader />
  }

  return (
    <div className={`tumaet-ui-root ${classes.page}`}>
      {booking.state === 'failed' && (
        <EmptyState
          variant='plain'
          title='Your booking page could not be opened'
          description={booking.problem}
          actions={<Button onClick={() => setAttempts((count) => count + 1)}>Try again</Button>}
        />
      )}
      {booking.state === 'completed' && (
        <Stack>
          <PageHeader title='Interview process completed' meta={topic?.title} />
          <Section>
            <p className={classes.text}>
              The interviews for this topic have been marked as completed. You can no longer book a
              slot. If you still expect an interview, contact the supervisors of the topic.
            </p>
          </Section>
        </Stack>
      )}
      {(booking.state === 'booked' || booking.state === 'open') && (
        <InterviewProcessProvider excludeBookedSlots autoFetchInterviewees={false}>
          {booking.state === 'booked' ? (
            <BookedInterview
              slot={booking.slot}
              topic={topic}
              onCancelled={() => setBooking({ state: 'open' })}
            />
          ) : (
            <SlotChoice topic={topic} onBook={book} />
          )}
        </InterviewProcessProvider>
      )}
    </div>
  )
}

export default InterviewBookingPage
