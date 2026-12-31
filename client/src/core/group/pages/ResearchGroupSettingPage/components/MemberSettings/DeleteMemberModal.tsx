import type { RefObject } from 'react'
import { useId, useState } from 'react'
import { Button } from '@tumaet/ui-react'
import { Modal, ModalBody } from '@/core/ui/Modal'
import { MemberOpenWork } from './MemberOpenWork'

interface IDeleteMemberModalProps {
  name: string
  /** Address that the open topics and theses of the member are loaded from. */
  openWorkPath: string
  opened: boolean
  onClose: () => void
  onConfirm: () => Promise<unknown>
  finalFocus?: RefObject<HTMLElement | null>
}

const DeleteMemberModal = (props: IDeleteMemberModalProps) => {
  const { name, openWorkPath, opened, onClose, onConfirm, finalFocus } = props

  const questionId = useId()
  const [removing, setRemoving] = useState(false)

  const remove = async () => {
    setRemoving(true)
    try {
      await onConfirm()
    } finally {
      setRemoving(false)
      onClose()
    }
  }

  return (
    <Modal
      title='Remove member'
      role='alertdialog'
      describedBy={questionId}
      opened={opened}
      onClose={onClose}
      busy={removing}
      finalFocus={finalFocus}
    >
      <ModalBody
        actions={
          <Button severity='danger' loading={removing} onClick={() => void remove()}>
            Remove member
          </Button>
        }
      >
        <p id={questionId}>
          {name} leaves the research group and loses all roles in it. You can add them again later.
        </p>
        <MemberOpenWork name={name} path={openWorkPath} />
      </ModalBody>
    </Modal>
  )
}

export default DeleteMemberModal
