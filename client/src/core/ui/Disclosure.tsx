import type { ReactNode } from 'react'
import { useState } from 'react'
import { CaretDownIcon } from '@phosphor-icons/react'
import { Panel, PanelContent, PanelTrigger } from '@tumaet/ui-react'
import classes from './Disclosure.module.css'

interface IDisclosureProps {
  title: ReactNode
  /** Shown at the end of the title, such as a number or a state. */
  meta?: ReactNode
  defaultOpen?: boolean
  /** Together with `onOpenChange`, if the owner decides what is open. */
  open?: boolean
  onOpenChange?: (open: boolean) => void
  /** Leaves out the border, inside of a `Section` or a list. */
  plain?: boolean
  children: ReactNode
}

/** Content below a title that is hidden until somebody wants to see it. */
export const Disclosure = (props: IDisclosureProps) => {
  const { title, meta, defaultOpen = false, onOpenChange, plain = false, children } = props

  const [isOpen, setIsOpen] = useState(defaultOpen)
  const open = props.open ?? isOpen

  return (
    <Panel
      open={open}
      onOpenChange={(next) => {
        setIsOpen(next)
        onOpenChange?.(next)
      }}
      className={classes.disclosure}
      data-plain={plain || undefined}
    >
      <PanelTrigger render={<button type='button' className={classes.trigger} />}>
        <CaretDownIcon aria-hidden className={classes.icon} />
        <span className={classes.title}>{title}</span>
        {meta && <span className={classes.meta}>{meta}</span>}
      </PanelTrigger>
      <PanelContent className={classes.content}>
        <div className={classes.body}>{children}</div>
      </PanelContent>
    </Panel>
  )
}
