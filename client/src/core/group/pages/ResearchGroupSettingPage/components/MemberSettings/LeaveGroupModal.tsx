import type { RefObject } from 'react'
import { useId, useState } from 'react'
import { Button } from '@tumaet/ui-react'
import { Modal, ModalBody } from '@/core/ui/Modal'
import { MemberOpenWork } from './MemberOpenWork'
import type { ISuccessor } from './members'

/** Usernames of the people who take over. Without one, the person who leaves keeps the role. */
export interface IWorkSuccessors {
  examiner: string | null
  supervisor: string | null
}

interface ILeaveGroupModalProps {
  /** Also the label of the button. */
  title: string
  /** What happens. */
  question: string
  /** The person who leaves the group. */
  name: string
  /** Address that the open topics and theses of the person are loaded from. */
  openWorkPath: string
  successors: ISuccessor[]
  opened: boolean
  onClose: () => void
  /** Resolves with whether it worked. The dialog stays open if not. */
  onConfirm: (successors: IWorkSuccessors) => Promise<boolean>
  finalFocus?: RefObject<HTMLElement | null>
}

/** Asks who takes over the open topics and theses before somebody leaves a research group. */
export const LeaveGroupModal = (props: ILeaveGroupModalProps) => {
  const { title, opened, onClose, onConfirm, finalFocus, ...content } = props

  const questionId = useId()
  const [leaving, setLeaving] = useState(false)

  const confirm = async (successors: IWorkSuccessors) => {
    setLeaving(true)
    try {
      if (await onConfirm(successors)) {
        onClose()
      }
    } finally {
      setLeaving(false)
    }
  }

  return (
    <Modal
      title={title}
      role='alertdialog'
      describedBy={questionId}
      opened={opened}
      onClose={onClose}
      busy={leaving}
      finalFocus={finalFocus}
    >
      <LeaveGroupContent
        {...content}
        title={title}
        questionId={questionId}
        leaving={leaving}
        onConfirm={(successors) => void confirm(successors)}
      />
    </Modal>
  )
}

interface ILeaveGroupContentProps extends Pick<
  ILeaveGroupModalProps,
  'title' | 'question' | 'name' | 'openWorkPath' | 'successors'
> {
  questionId: string
  leaving: boolean
  onConfirm: (successors: IWorkSuccessors) => void
}

const LeaveGroupContent = (props: ILeaveGroupContentProps) => {
  const { title, question, name, openWorkPath, successors, questionId, leaving, onConfirm } = props

  const [chosen, setChosen] = useState<IWorkSuccessors>({ examiner: null, supervisor: null })

  return (
    <ModalBody
      actions={
        <Button severity='danger' loading={leaving} onClick={() => onConfirm(chosen)}>
          {title}
        </Button>
      }
    >
      <p id={questionId}>{question}</p>
      <MemberOpenWork
        name={name}
        path={openWorkPath}
        successors={successors}
        chosen={chosen}
        onChoose={setChosen}
      />
    </ModalBody>
  )
}
