import type { ReactNode } from 'react'
import {
  Tag,
  Tooltip,
  TooltipPopup,
  TooltipPortal,
  TooltipPositioner,
  TooltipTrigger,
} from '@tumaet/ui-react'
import type { TagSeverity } from '@tumaet/ui-react'
import classes from './ExplainedTag.module.css'

interface IExplainedTagProps {
  /** Says what the tag means, on hover and with the keyboard. */
  explanation: string
  severity?: TagSeverity
  children: ReactNode
}

/** Small tag whose meaning is not obvious to everybody. */
const ExplainedTag = ({ explanation, severity, children }: IExplainedTagProps) => (
  <Tooltip>
    <TooltipTrigger
      render={<Tag size='sm' severity={severity} tabIndex={0} className={classes.tag} />}
    >
      {children}
    </TooltipTrigger>
    <TooltipPortal>
      <TooltipPositioner>
        <TooltipPopup>{explanation}</TooltipPopup>
      </TooltipPositioner>
    </TooltipPortal>
  </Tooltip>
)

export default ExplainedTag
