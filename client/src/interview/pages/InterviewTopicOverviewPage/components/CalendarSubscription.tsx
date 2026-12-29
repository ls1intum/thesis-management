import { useCallback, useEffect, useState } from 'react'
import { CalendarDotsIcon } from '@phosphor-icons/react'
import {
  Button,
  Popover,
  PopoverPopup,
  PopoverPortal,
  PopoverPositioner,
  PopoverTitle,
  PopoverTrigger,
  Skeleton,
} from '@tumaet/ui-react'
import LabeledItem from '@/core/components/LabeledItem/LabeledItem'
import { GLOBAL_CONFIG } from '@/core/config/global'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { LoadingFailed } from '@/core/ui/LoadingFailed'
import { Stack } from '@/core/ui/Stack'
import { showSimpleError, showSimpleSuccess } from '@/core/utils/notification'
import type { IInterviewCalendar } from '@/interview/requests/responses/interview'
import classes from './InterviewSlots.module.css'

const requestAddress = (path: string) =>
  doRequest<IInterviewCalendar>(`/v2/calendar/interviews/${path}`, {
    method: 'POST',
    requiresAuth: true,
  })

const CalendarAddress = () => {
  const [token, setToken] = useState<string>()
  const [hasFailed, setHasFailed] = useState(false)
  const [isBusy, setIsBusy] = useState(false)

  const load = useCallback(async () => {
    setIsBusy(true)
    const response = await requestAddress('address')
    setIsBusy(false)
    setHasFailed(!response.ok)
    if (response.ok) {
      setToken(response.data.token)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const replace = async () => {
    setIsBusy(true)
    const response = await requestAddress('address/replace')
    setIsBusy(false)
    if (response.ok) {
      setToken(response.data.token)
      showSimpleSuccess('The calendar has a new address. The previous one no longer works.')
    } else {
      showSimpleError(getApiResponseErrorMessage(response))
    }
  }

  if (hasFailed) {
    return (
      <LoadingFailed
        title='The calendar address could not be loaded'
        headingLevel={3}
        onRetry={() => void load()}
        retrying={isBusy}
      />
    )
  }

  if (!token) {
    return <Skeleton height='3rem' />
  }

  const url = `${GLOBAL_CONFIG.server_host}/api/v2/calendar/interviews/personal/${token}`

  return (
    <>
      <LabeledItem label='Calendar address' value={url} copyText={url} />
      <p>
        If somebody else got to know the address, create a new one. You then have to subscribe
        again.
      </p>
      <div>
        <Button
          size='small'
          variant='outlined'
          severity='secondary'
          loading={isBusy}
          onClick={() => void replace()}
        >
          Create new address
        </Button>
      </div>
    </>
  )
}

/** Address with which a calendar app shows the interviews of the user. */
export const CalendarSubscription = () => (
  <Popover>
    <PopoverTrigger
      render={
        <Button size='small' variant='outlined' severity='secondary' icon={<CalendarDotsIcon />} />
      }
    >
      Subscribe to calendar
    </PopoverTrigger>
    <PopoverPortal>
      <PopoverPositioner align='end' sideOffset={6} collisionPadding={12}>
        <PopoverPopup className={classes.subscription}>
          <Stack gap='sm'>
            <PopoverTitle>Subscribe to calendar</PopoverTitle>
            <p>
              Add this address to your calendar app to see the slots of all your interview processes
              there, with interviewees and meeting links. Keep it to yourself: whoever has the
              address can open the calendar without logging in.
            </p>
            <CalendarAddress />
          </Stack>
        </PopoverPopup>
      </PopoverPositioner>
    </PopoverPortal>
  </Popover>
)
