import type { ComponentProps, ReactElement } from 'react'
import {
  Button,
  Tooltip,
  TooltipPopup,
  TooltipPortal,
  TooltipPositioner,
  TooltipTrigger,
} from '@tumaet/ui-react'

interface IIconButtonProps extends Omit<ComponentProps<typeof Button>, 'children' | 'aria-label'> {
  /** Says what the button does, to screen readers and in a tooltip. */
  label: string
  icon: ReactElement
}

/** Button without a visible text. */
export const IconButton = ({ label, ...props }: IIconButtonProps) => (
  <Tooltip>
    <TooltipTrigger
      render={
        <Button size='small' variant='text' severity='secondary' {...props} aria-label={label} />
      }
    />
    <TooltipPortal>
      <TooltipPositioner>
        <TooltipPopup>{label}</TooltipPopup>
      </TooltipPositioner>
    </TooltipPortal>
  </Tooltip>
)
