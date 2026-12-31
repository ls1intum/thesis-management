import { useRef, useState } from 'react'
import { TrashIcon, UserMinusIcon, UserPlusIcon } from '@phosphor-icons/react'
import { ActionMenu } from '@/core/ui/ActionMenu'
import type { IWorkSuccessors } from './LeaveGroupModal'
import { LeaveGroupModal } from './LeaveGroupModal'
import type { ISuccessor } from './members'

interface IMemberActionsProps {
  name: string
  openWorkPath: string
  /** Who can take over the open work of the member. */
  successors: ISuccessor[]
  isGroupAdmin: boolean
  onToggleGroupAdmin: () => void
  /** Resolves with whether it worked. */
  onRemove: (successors: IWorkSuccessors) => Promise<boolean>
}

export const MemberActions = (props: IMemberActionsProps) => {
  const { name, openWorkPath, successors, isGroupAdmin, onToggleGroupAdmin, onRemove } = props

  const [isRemoving, setIsRemoving] = useState(false)
  const menuButton = useRef<HTMLButtonElement>(null)

  return (
    <>
      <ActionMenu
        label={`More actions for ${name}`}
        buttonRef={menuButton}
        actions={[
          {
            label: isGroupAdmin ? 'Remove as group admin' : 'Make group admin',
            icon: isGroupAdmin ? <UserMinusIcon /> : <UserPlusIcon />,
            onSelect: onToggleGroupAdmin,
          },
          {
            label: 'Remove from group',
            icon: <TrashIcon />,
            danger: true,
            onSelect: () => setIsRemoving(true),
          },
        ]}
      />
      <LeaveGroupModal
        title='Remove member'
        question={`${name} leaves the research group and loses all roles in it. You can add them again later.`}
        name={name}
        openWorkPath={openWorkPath}
        successors={successors}
        opened={isRemoving}
        onClose={() => setIsRemoving(false)}
        onConfirm={onRemove}
        finalFocus={menuButton}
      />
    </>
  )
}
