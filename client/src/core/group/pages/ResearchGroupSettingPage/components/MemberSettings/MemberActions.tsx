import { useRef, useState } from 'react'
import { TrashIcon, UserMinusIcon, UserPlusIcon } from '@phosphor-icons/react'
import { ActionMenu } from '@/core/ui/ActionMenu'
import DeleteMemberModal from './DeleteMemberModal'

interface IMemberActionsProps {
  name: string
  openWorkPath: string
  isGroupAdmin: boolean
  onToggleGroupAdmin: () => void
  onRemove: () => Promise<unknown>
}

export const MemberActions = (props: IMemberActionsProps) => {
  const { name, openWorkPath, isGroupAdmin, onToggleGroupAdmin, onRemove } = props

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
      <DeleteMemberModal
        name={name}
        openWorkPath={openWorkPath}
        opened={isRemoving}
        onClose={() => setIsRemoving(false)}
        onConfirm={onRemove}
        finalFocus={menuButton}
      />
    </>
  )
}
