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
  const { interviewSlots, interviewSlotsLoading, interviewSlotsFailed, fetchInterviewSlots } =
    useInterviewProcessContext()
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
            // Saving replaces all slots, so the dialog has to know the ones that are there
            disabled={disabled || interviewSlotsFailed || (isEmpty && interviewSlotsLoading)}
            onClick={() => setEditing(true)}
          >
            Add or edit slots
          </Button>
        </>
      }
    >
      {interviewSlotsFailed ? (
        <EmptyState
          variant='plain'
          headingLevel={3}
          title='The interview slots could not be loaded'
          actions={
            <Button loading={interviewSlotsLoading} onClick={fetchInterviewSlots}>
              Try again
            </Button>
          }
        />
      ) : !isEmpty ? (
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
