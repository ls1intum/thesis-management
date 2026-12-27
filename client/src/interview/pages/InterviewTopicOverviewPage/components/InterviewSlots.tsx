import { useState } from 'react'
import { PlusIcon } from '@phosphor-icons/react'
import { Button, EmptyState } from '@tumaet/ui-react'
import { Loading } from '@/core/ui/Loading'
import { Section } from '@/core/ui/Section'
import { useInterviewProcessContext } from '@/interview/providers/InterviewProcessProvider/hooks'
import AddSlotsModal from './AddSlotsModal'
import { CalendarSubscription } from './CalendarSubscription'
import { SlotDays } from './SlotDays'

interface IInterviewSlotsProps {
  /** The interview process is completed. */
  disabled?: boolean
}

/** Slots of the interview process with the people who booked them. */
export const InterviewSlots = ({ disabled = false }: IInterviewSlotsProps) => {
  const { interviewSlots, interviewSlotsLoading } = useInterviewProcessContext()
  const [editing, setEditing] = useState(false)

  const isEmpty = Object.keys(interviewSlots).length === 0

  return (
    <Section
      title='Interview slots'
      actions={
        <>
          <CalendarSubscription />
          <Button
            size='small'
            icon={<PlusIcon />}
            // The dialog starts with the slots that are there
            disabled={disabled || (isEmpty && interviewSlotsLoading)}
            onClick={() => setEditing(true)}
          >
            Add or edit slots
          </Button>
        </>
      }
    >
      {!isEmpty ? (
        <SlotDays days={interviewSlots} disabled={disabled} />
      ) : interviewSlotsLoading ? (
        <Loading>Loading interview slots</Loading>
      ) : (
        <EmptyState
          variant='plain'
          headingLevel={3}
          title='No interview slots yet'
          description='Add days and times so that interviewees can book an interview.'
        />
      )}
      <AddSlotsModal
        slotModalOpen={editing}
        setSlotModalOpen={setEditing}
        interviewSlotItems={interviewSlots}
      />
    </Section>
  )
}
