import { CalendarDotsIcon } from '@phosphor-icons/react'
import {
  Button,
  Popover,
  PopoverPopup,
  PopoverPortal,
  PopoverPositioner,
  PopoverTitle,
  PopoverTrigger,
} from '@tumaet/ui-react'
import LabeledItem from '@/core/components/LabeledItem/LabeledItem'
import { GLOBAL_CONFIG } from '@/core/config/global'
import { useUser } from '@/core/hooks/authentication'
import { Stack } from '@/core/ui/Stack'
import classes from './InterviewSlots.module.css'

/** Address with which a calendar app shows the interviews of the user. */
export const CalendarSubscription = () => {
  const user = useUser()
  const url = `${GLOBAL_CONFIG.server_host}/api/v2/calendar/interviews/user/${user?.userId ?? ''}`

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            size='small'
            variant='outlined'
            severity='secondary'
            icon={<CalendarDotsIcon />}
          />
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
                Add this address to your calendar app to see the slots of all your interview
                processes there. Everybody who has the address can open the calendar, so it does not
                name the interviewees.
              </p>
              <LabeledItem label='Calendar address' value={url} copyText={url} />
            </Stack>
          </PopoverPopup>
        </PopoverPositioner>
      </PopoverPortal>
    </Popover>
  )
}
