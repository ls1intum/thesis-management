import type { FormEvent } from 'react'
import { useState } from 'react'
import { Button, EmptyState } from '@tumaet/ui-react'
import type { ITopic } from '@/core/topic/requests/responses/topic'
import { Loading } from '@/core/ui/Loading'
import { PageHeader } from '@/core/ui/PageHeader'
import { Section } from '@/core/ui/Section'
import { Stack } from '@/core/ui/Stack'
import { useInterviewProcessContext } from '@/interview/providers/InterviewProcessProvider/hooks'
import type { IInterviewSlot } from '@/interview/requests/responses/interview'
import classes from '../InterviewBookingPage.module.css'
import { formatSlotDay, formatSlotLength, formatSlotTime } from './slot'
import { SlotPlace } from './SlotPlace'
import { ThesisTopic } from './ThesisTopic'

interface ISlotChoiceProps {
  topic: ITopic | undefined
  /** Resolves with whether it worked. */
  onBook: (slot: IInterviewSlot) => Promise<boolean>
}

/** Days with their free times. One of them can be chosen and booked. */
export const SlotChoice = ({ topic, onBook }: ISlotChoiceProps) => {
  const { interviewSlots, interviewSlotsLoading, interviewSlotsFailed, fetchInterviewSlots } =
    useInterviewProcessContext()

  const [selectedId, setSelectedId] = useState<string>()
  const [isMissing, setIsMissing] = useState(false)
  const [isBooking, setIsBooking] = useState(false)

  const days = Object.entries(interviewSlots)
    .filter(([, slots]) => slots.length > 0)
    .sort(([a], [b]) => a.localeCompare(b))
  const selected = days.flatMap(([, slots]) => slots).find(({ slotId }) => slotId === selectedId)

  const book = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!selected) {
      setIsMissing(true)
      event.currentTarget.querySelector<HTMLElement>('input[type="radio"]')?.focus()
      return
    }

    setIsBooking(true)
    const isBooked = await onBook(selected)
    setIsBooking(false)

    if (!isBooked) {
      // Somebody else may have been faster
      setSelectedId(undefined)
      fetchInterviewSlots()
    }
  }

  const slotList = () => {
    if (interviewSlotsLoading) {
      return <Loading>Loading free slots</Loading>
    }

    if (interviewSlotsFailed) {
      return (
        <EmptyState
          variant='plain'
          headingLevel={3}
          title='The free slots could not be loaded'
          actions={<Button onClick={fetchInterviewSlots}>Try again</Button>}
        />
      )
    }

    if (days.length === 0) {
      return (
        <EmptyState
          variant='plain'
          headingLevel={3}
          title='No free slots at the moment'
          description={
            topic?.supervisors?.length
              ? 'Ask the supervisors of the topic for another date, or look here again later.'
              : 'Ask the research group for another date, or look here again later.'
          }
        />
      )
    }

    return (
      <div className={classes.days}>
        {days.map(([day, slots]) => (
          <fieldset key={day} className={classes.day}>
            <legend>{formatSlotDay(slots[0])}</legend>
            <div className={classes.slots}>
              {slots.map((slot) => (
                <label key={slot.slotId} className={classes.slot}>
                  <input
                    type='radio'
                    name='slot'
                    value={slot.slotId}
                    checked={slot.slotId === selectedId}
                    onChange={() => {
                      setSelectedId(slot.slotId)
                      setIsMissing(false)
                    }}
                  />
                  <span className={classes.time}>{formatSlotTime(slot)}</span>
                  <span className={classes.length}>
                    {formatSlotLength(slot)}
                    {slot.streamUrl && !slot.location && ', online'}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
    )
  }

  return (
    <form noValidate onSubmit={(event) => void book(event)}>
      <Stack>
        <PageHeader title='Choose your interview slot' meta={topic?.title} />
        <div className={classes.columns}>
          <Section title='Free slots'>{slotList()}</Section>
          {topic && <ThesisTopic topic={topic} />}
        </div>
        {days.length > 0 && (
          <div className={classes.confirm}>
            <div
              role='status'
              className={classes.choice}
              data-missing={(isMissing && !selected) || undefined}
            >
              {selected ? (
                <>
                  <strong>
                    {formatSlotDay(selected)}, {formatSlotTime(selected)}
                  </strong>
                  <span className={classes.place}>
                    <SlotPlace slot={selected} />
                  </span>
                </>
              ) : isMissing ? (
                'Choose a time first.'
              ) : (
                'Choose a time to book your interview.'
              )}
            </div>
            <Button type='submit' loading={isBooking}>
              Book interview
            </Button>
          </div>
        )}
      </Stack>
    </form>
  )
}
