import { useState } from 'react'
import { Button } from '@tumaet/ui-react'
import { Person } from '@/core/ui/Person'
import { formatDate, formatUser } from '@/core/utils/format'
import type { IInterviewSlot } from '@/interview/requests/responses/interview'
import AssignIntervieweeToSlotModal from './AssignIntervieweeToSlotModal'
import CancelSlotConfirmationModal from './CancelSlotConfirmationModal'
import classes from './InterviewSlots.module.css'
import SlotItem, { formatSlotTime } from './SlotItem'

interface IBookableSlotProps {
  slot: IInterviewSlot
  disabled: boolean
}

/** Slot with the person who booked it. As long as it is not over, it can be assigned and cancelled. */
export const BookableSlot = ({ slot, disabled }: IBookableSlotProps) => {
  const [assigning, setAssigning] = useState(false)
  const [cancelling, setCancelling] = useState(false)

  const isPast = slot.endDate <= new Date()
  const isAssignable = !isPast && !disabled
  const user = slot.bookedBy?.user

  return (
    <SlotItem slot={slot} withLocation isPast={isPast}>
      <div className={classes.booking}>
        {user ? (
          <Person user={user} />
        ) : (
          <span className={classes.free}>{isAssignable ? 'Bookable' : 'No interview'}</span>
        )}
        {isAssignable && (
          <Button
            size='small'
            variant='text'
            severity='secondary'
            aria-label={
              user
                ? `Cancel the interview with ${formatUser(user)}`
                : `Assign the slot on ${formatDate(slot.startDate)}, ${formatSlotTime(slot)}`
            }
            onClick={() => (user ? setCancelling(true) : setAssigning(true))}
          >
            {user ? 'Cancel' : 'Assign'}
          </Button>
        )}
      </div>
      <AssignIntervieweeToSlotModal
        slot={slot}
        assignModalOpen={assigning}
        setAssignModalOpen={setAssigning}
      />
      <CancelSlotConfirmationModal
        slot={slot}
        cancelModalOpen={cancelling}
        setCancelModalOpen={setCancelling}
      />
    </SlotItem>
  )
}
