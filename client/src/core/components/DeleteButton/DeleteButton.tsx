import { useId } from 'react'
import { TrashIcon } from '@phosphor-icons/react'
import {
  Button,
  Tooltip,
  TooltipPopup,
  TooltipPortal,
  TooltipPositioner,
  TooltipTrigger,
} from '@tumaet/ui-react'

interface IDeleteButtonProps {
  /** Names the thing that is deleted, such as "Delete comment". */
  label: string
  onClick: () => unknown
  /** Reason why it cannot be deleted. The button stays reachable, so that people can find it out. */
  blockedBy?: string
}

const DeleteButton = ({ label, onClick, blockedBy }: IDeleteButtonProps) => {
  const reasonId = useId()

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            severity='danger'
            variant='text'
            size='small'
            icon={<TrashIcon />}
            aria-label={label}
            aria-disabled={blockedBy ? true : undefined}
            aria-describedby={blockedBy ? reasonId : undefined}
            onClick={blockedBy ? undefined : () => onClick()}
          />
        }
      />
      {blockedBy && (
        <span id={reasonId} hidden>
          {blockedBy}
        </span>
      )}
      <TooltipPortal>
        <TooltipPositioner>
          <TooltipPopup>{blockedBy ?? label}</TooltipPopup>
        </TooltipPositioner>
      </TooltipPortal>
    </Tooltip>
  )
}

export default DeleteButton
