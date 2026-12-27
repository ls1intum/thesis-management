import { Button } from '@tumaet/ui-react'
import LabeledItem from '@/core/components/LabeledItem/LabeledItem'
import { Modal, ModalBody } from '@/core/ui/Modal'
import { Person } from '@/core/ui/Person'
import { useInterviewProcessContext } from '@/interview/providers/InterviewProcessProvider/hooks'
import type { IInterviewSlot } from '@/interview/requests/responses/interview'
import SlotItem from './SlotItem'

interface ICancelSlotConfirmationModalProps {
  cancelModalOpen: boolean
  setCancelModalOpen: (open: boolean) => void
  slot?: IInterviewSlot
  onCancelSucessfull?: () => void
}

/** Asks interviewees as well as staff before an interview is cancelled. */
const CancelSlotConfirmationModal = (props: ICancelSlotConfirmationModalProps) => {
  const { cancelModalOpen, setCancelModalOpen, slot, onCancelSucessfull } = props
  const { bookingLoading, cancelSlot } = useInterviewProcessContext()

  const close = () => setCancelModalOpen(false)

  return (
    <Modal
      title='Confirm cancellation'
      opened={cancelModalOpen}
      onClose={close}
      busy={bookingLoading}
    >
      <ModalBody
        actions={
          <>
            <Button
              variant='outlined'
              severity='secondary'
              disabled={bookingLoading}
              onClick={close}
            >
              Close
            </Button>
            <Button
              severity='danger'
              loading={bookingLoading}
              disabled={!slot}
              onClick={() => {
                if (slot) {
                  cancelSlot(slot.slotId, () => {
                    close()
                    onCancelSucessfull?.()
                  })
                }
              }}
            >
              Cancel interview
            </Button>
          </>
        }
      >
        <p>
          Are you sure you want to cancel this interview slot booking? The slot can be booked again
          afterwards, and an email informs about the cancellation.
        </p>
        {slot?.bookedBy && (
          <LabeledItem label='Interviewee' value={<Person user={slot.bookedBy.user} />} />
        )}
        {slot && <LabeledItem label='Booked slot' value={<SlotItem slot={slot} withDate />} />}
      </ModalBody>
    </Modal>
  )
}

export default CancelSlotConfirmationModal
