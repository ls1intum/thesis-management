import { Button, Message } from '@tumaet/ui-react'
import { Modal, ModalBody } from '@/core/ui/Modal'
import { PersonList } from '@/core/ui/PersonList'
import { pluralize } from '@/core/utils/format'
import type { IMinimalUser } from '@/core/user/requests/responses/user'
import { useInterviewProcessContext } from '@/interview/providers/InterviewProcessProvider/hooks'

interface IInviteConfirmationModalProps {
  opened: boolean
  onClose: () => void
  users: IMinimalUser[]
  sending: boolean
  onSend: () => void
}

/** Shows who gets an invitation and warns if there are not enough slots for them. */
const InviteConfirmationModal = (props: IInviteConfirmationModalProps) => {
  const { opened, onClose, users, sending, onSend } = props
  const { interviewSlots } = useInterviewProcessContext()

  const freeSlots = Object.values(interviewSlots)
    .flat()
    .filter((slot) => !slot.bookedBy && slot.startDate > new Date()).length

  return (
    <Modal
      title={`Send ${pluralize('invitation', users.length)}`}
      opened={opened}
      onClose={onClose}
      busy={sending}
    >
      <ModalBody
        actions={
          <>
            <Button variant='outlined' severity='secondary' disabled={sending} onClick={onClose}>
              Cancel
            </Button>
            <Button loading={sending} onClick={onSend}>
              {`Send ${users.length} ${pluralize('invitation', users.length)}`}
            </Button>
          </>
        }
      >
        <p>
          {users.length === 1 ? 'This interviewee gets' : 'These interviewees get'} an email with a
          link to book an interview slot.
        </p>
        <PersonList users={users} />
        {freeSlots < users.length && (
          <Message severity='warn'>
            {`${freeSlots === 0 ? 'No' : `Only ${freeSlots}`} future ${pluralize('slot', freeSlots)} ${
              freeSlots === 1 ? 'is' : 'are'
            } free for ${users.length} ${pluralize('interviewee', users.length)}. Add more slots before you send the invitations.`}
          </Message>
        )}
      </ModalBody>
    </Modal>
  )
}

export default InviteConfirmationModal
