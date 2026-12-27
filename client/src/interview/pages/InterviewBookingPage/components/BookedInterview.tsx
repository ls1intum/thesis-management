import { useState } from 'react'
import { Button } from '@tumaet/ui-react'
import LabeledItem from '@/core/components/LabeledItem/LabeledItem'
import type { ITopic } from '@/core/topic/requests/responses/topic'
import { PageHeader } from '@/core/ui/PageHeader'
import { Section } from '@/core/ui/Section'
import { Stack } from '@/core/ui/Stack'
import uiClasses from '@/core/ui/ui.module.css'
import CancelSlotConfirmationModal from '@/interview/pages/InterviewTopicOverviewPage/components/CancelSlotConfirmationModal'
import type { IInterviewSlot } from '@/interview/requests/responses/interview'
import classes from '../InterviewBookingPage.module.css'
import { formatSlotDay, formatSlotLength, formatSlotTime } from './slot'
import { SlotPlace } from './SlotPlace'
import { ThesisTopic } from './ThesisTopic'

interface IBookedInterviewProps {
  slot: IInterviewSlot
  topic: ITopic | undefined
  onCancelled: () => void
}

/** When and where the interview takes place, with the way to another slot. */
export const BookedInterview = ({ slot, topic, onCancelled }: IBookedInterviewProps) => {
  const [cancelling, setCancelling] = useState(false)

  return (
    <Stack>
      <PageHeader title='Interview scheduled' meta='You have booked an interview slot.' />
      <div className={classes.columns}>
        <Stack>
          <Section title='Your interview'>
            <div className={uiClasses.fields}>
              <LabeledItem label='Date' value={formatSlotDay(slot)} />
              <LabeledItem
                label='Time'
                value={`${formatSlotTime(slot)} (${formatSlotLength(slot)})`}
              />
              <LabeledItem label='Location' value={<SlotPlace slot={slot} />} />
            </div>
          </Section>
          <Section title='Do you need another time?'>
            <Stack>
              <p className={classes.text}>
                Cancel this interview first, then choose another slot. Your current slot becomes
                free for others right away.
              </p>
              <div>
                <Button severity='danger' variant='outlined' onClick={() => setCancelling(true)}>
                  Cancel interview
                </Button>
              </div>
            </Stack>
          </Section>
        </Stack>
        {topic && <ThesisTopic topic={topic} />}
      </div>
      <CancelSlotConfirmationModal
        cancelModalOpen={cancelling}
        setCancelModalOpen={setCancelling}
        slot={slot}
        onCancelSucessfull={onCancelled}
      />
    </Stack>
  )
}
