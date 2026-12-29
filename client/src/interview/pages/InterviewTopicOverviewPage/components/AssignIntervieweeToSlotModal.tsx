import { useEffect, useState } from 'react'
import { Button } from '@tumaet/ui-react'
import LabeledItem from '@/core/components/LabeledItem/LabeledItem'
import { useForm } from '@/core/hooks/form'
import { Loading } from '@/core/ui/Loading'
import { LoadingFailed } from '@/core/ui/LoadingFailed'
import { Modal, ModalBody } from '@/core/ui/Modal'
import { PersonList } from '@/core/ui/PersonList'
import { RadioField } from '@/core/ui/RadioField'
import { formatUser } from '@/core/utils/format'
import { useInterviewProcessContext } from '@/interview/providers/InterviewProcessProvider/hooks'
import type {
  IIntervieweeLightWithNextSlot,
  IInterviewSlot,
} from '@/interview/requests/responses/interview'
import SlotItem from './SlotItem'

interface IAssignIntervieweeToSlotModalProps {
  slot: IInterviewSlot
  assignModalOpen: boolean
  setAssignModalOpen: (open: boolean) => void
}

const AssignIntervieweeToSlotModal = (props: IAssignIntervieweeToSlotModalProps) => {
  const { slot, assignModalOpen, setAssignModalOpen } = props
  const { bookingLoading } = useInterviewProcessContext()

  const close = () => setAssignModalOpen(false)

  return (
    <Modal
      title='Assign interviewee'
      opened={assignModalOpen}
      onClose={close}
      busy={bookingLoading}
    >
      <AssignForm slot={slot} onClose={close} />
    </Modal>
  )
}

const AssignForm = ({ slot, onClose }: { slot: IInterviewSlot; onClose: () => void }) => {
  const { bookSlot, bookingLoading, fetchPossibleInterviewees } = useInterviewProcessContext()
  const [interviewees, setInterviewees] = useState<IIntervieweeLightWithNextSlot[]>()
  const [failed, setFailed] = useState(false)
  const [attempts, setAttempts] = useState(0)

  const { field, onSubmit } = useForm<{ userId: string | null }>({
    initialValues: { userId: null },
    validate: ({ userId }) => ({ userId: userId ? undefined : 'Choose an interviewee.' }),
  })

  useEffect(() => {
    let isOpen = true
    setFailed(false)
    // Everybody, whatever the list on the page is limited to
    void fetchPossibleInterviewees(undefined, 'ALL', false).then((all) => {
      if (isOpen) {
        setInterviewees(all)
        setFailed(!all)
      }
    })
    return () => {
      isOpen = false
    }
  }, [fetchPossibleInterviewees, attempts])

  const available = interviewees?.filter(({ nextSlot }) => !nextSlot) ?? []
  const booked = interviewees?.filter(({ nextSlot }) => nextSlot) ?? []

  return (
    <ModalBody
      onSubmit={onSubmit(({ userId }) => userId && bookSlot(slot.slotId, userId, onClose))}
      actions={
        <>
          <Button
            variant='outlined'
            severity='secondary'
            disabled={bookingLoading}
            onClick={onClose}
          >
            Cancel
          </Button>
          {available.length > 0 && (
            <Button type='submit' loading={bookingLoading}>
              Assign interviewee
            </Button>
          )}
        </>
      }
    >
      <LabeledItem label='Slot' value={<SlotItem slot={slot} withDate withLocation />} />
      {failed ? (
        <LoadingFailed
          title='The interviewees could not be loaded'
          headingLevel={3}
          onRetry={() => setAttempts((count) => count + 1)}
        />
      ) : !interviewees ? (
        <Loading>Loading interviewees</Loading>
      ) : available.length > 0 ? (
        <RadioField
          label='Interviewee'
          hint='They get an email with the details of the interview.'
          required
          options={available.map(({ user }) => ({
            value: user.userId,
            label: formatUser(user) || 'Unknown person',
          }))}
          {...field('userId')}
        />
      ) : (
        <p>There is nobody without a slot. Add interviewees or cancel another interview first.</p>
      )}
      {booked.length > 0 && (
        <LabeledItem
          label='Already booked a slot'
          value={<PersonList muted users={booked.map(({ user }) => user)} />}
        />
      )}
    </ModalBody>
  )
}

export default AssignIntervieweeToSlotModal
