import type { ReactNode, RefObject } from 'react'
import type { DialogSize } from '@tumaet/ui-react'
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogPopup,
  DialogPortal,
  DialogTitle,
} from '@tumaet/ui-react'
import classes from './ui.module.css'

interface IModalProps {
  title: string
  opened: boolean
  onClose: () => void
  size?: DialogSize
  /**
   * Element that gets the focus when the dialog closes. Needed when the element that opened the
   * dialog is gone by then, such as an entry of a menu.
   */
  finalFocus?: RefObject<HTMLElement | null>
  /** `alertdialog` for a question that has to be answered. */
  role?: 'alertdialog'
  /** Id of the text that is read out after the title. */
  describedBy?: string
  /** A `ModalBody`. It is removed when the dialog closes, so its state starts anew with every opening. */
  children: ReactNode
}

/** Dialog with a title and a close button. */
export const Modal = (props: IModalProps) => {
  const { title, opened, onClose, size = 'small', finalFocus, role, describedBy, children } = props

  return (
    <Dialog open={opened} onOpenChange={(open) => !open && onClose()}>
      <DialogPortal>
        <DialogBackdrop />
        <DialogPopup
          size={size}
          finalFocus={finalFocus}
          {...(role && { role })}
          {...(describedBy && { 'aria-describedby': describedBy })}
          // React passes events on from portals: a clickable row around this dialog must not react to them
          onClick={(event) => event.stopPropagation()}
        >
          <div className='tumaet-ui-dialog-header'>
            <DialogTitle>{title}</DialogTitle>
            <DialogClose />
          </div>
          {children}
        </DialogPopup>
      </DialogPortal>
    </Dialog>
  )
}

interface IModalBodyProps {
  /** Turns the body into a form. Called when its fields are valid. */
  onSubmit?: () => unknown
  /** Buttons below the content. They stay visible while the content scrolls. */
  actions?: ReactNode
  children: ReactNode
}

/** Content and actions of a `Modal`. */
export const ModalBody = ({ onSubmit, actions, children }: IModalBodyProps) => {
  const body = (
    <>
      <div className={`tumaet-ui-dialog-content ${classes.modalContent}`}>{children}</div>
      {actions && <div className='tumaet-ui-dialog-footer'>{actions}</div>}
    </>
  )

  return onSubmit ? (
    <form
      className={classes.modalForm}
      onSubmit={(event) => {
        event.preventDefault()
        // React passes events on from portals: a form around this dialog must not be submitted as well
        event.stopPropagation()
        onSubmit()
      }}
    >
      {body}
    </form>
  ) : (
    body
  )
}
