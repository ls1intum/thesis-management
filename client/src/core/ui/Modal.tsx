import type { FormEvent, ReactNode, RefObject } from 'react'
import { createContext, memo, use, useEffect, useMemo, useRef } from 'react'
import type { DialogSize } from '@tumaet/ui-react'
import {
  Button,
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogPopup,
  DialogPortal,
  DialogTitle,
} from '@tumaet/ui-react'
import { reportAttemptToLeave, useLeaveWarning, useUnsavedDialog } from '@/core/hooks/save-bar'
import { classNames } from './classNames'
import classes from './ui.module.css'

// The first field or button of the content. The close button comes earlier in the page, but whoever opens a dialog
// wants to use it: Enter must not close it right away. The buttons that format a text come before the text, but nobody
// starts there.
const FIRST_CONTROL =
  ':is(.tumaet-ui-dialog-content, .tumaet-ui-dialog-footer) :is(input, select, textarea, button, a[href], [tabindex]):not(:disabled, [tabindex="-1"], [role="toolbar"] *)'

// The owner of a dialog usually forgets what it was about when it closes. The dialog keeps showing it while it fades out.
const Content = memo(
  ({ children }: { opened: boolean; children: ReactNode }) => children,
  (_, next) => !next.opened,
)
Content.displayName = 'ModalContent'

/** What the content of a dialog shares with the dialog around it. */
interface IModalContext {
  close: () => void
  isUnsaved: RefObject<boolean>
}

const ModalContext = createContext<IModalContext>({
  close: () => undefined,
  isUnsaved: { current: false },
})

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
  /** An action is running: the dialog cannot be closed until it is done. */
  busy?: boolean
  /** `false` when a click next to the dialog must not close it. */
  closeOnOutsideClick?: boolean
  /** A `ModalBody`. It is removed when the dialog closes, so its state starts anew with every opening. */
  children: ReactNode
}

/** Dialog with a title and a close button. */
export const Modal = (props: IModalProps) => {
  const { title, opened, onClose, size = 'small', finalFocus, role, describedBy, children } = props
  const { busy = false, closeOnOutsideClick = true } = props

  const popup = useRef<HTMLDivElement>(null)
  const isUnsaved = useRef(false)

  const latestOnClose = useRef(onClose)
  useEffect(() => {
    latestOnClose.current = onClose
  }, [onClose])
  const context = useMemo(() => ({ close: () => latestOnClose.current(), isUnsaved }), [])

  const tryToClose = () => {
    if (isUnsaved.current) {
      reportAttemptToLeave()
    } else if (!busy) {
      onClose()
    }
  }

  return (
    <Dialog
      open={opened}
      onOpenChange={(open) => !open && tryToClose()}
      disablePointerDismissal={busy || !closeOnOutsideClick}
    >
      <DialogPortal>
        <DialogBackdrop />
        <DialogPopup
          size={size}
          ref={popup}
          // Touching a field would open the keyboard and cover half of the dialog
          initialFocus={(openType) =>
            openType === 'touch' || popup.current?.querySelector<HTMLElement>(FIRST_CONTROL)
          }
          finalFocus={finalFocus}
          {...(role && { role })}
          {...(describedBy && { 'aria-describedby': describedBy })}
          // React passes events on from portals: a clickable row around this dialog must not react to them
          onClick={(event) => event.stopPropagation()}
        >
          <Content opened={opened}>
            <div className='tumaet-ui-dialog-header'>
              <DialogTitle>{title}</DialogTitle>
              {!busy && <DialogClose />}
            </div>
            <ModalContext value={context}>{children}</ModalContext>
          </Content>
        </DialogPopup>
      </DialogPortal>
    </Dialog>
  )
}

interface IModalBodyProps {
  /** Turns the body into a form, such as with `useForm().onSubmit(…)`. */
  onSubmit?: (event: FormEvent<HTMLFormElement>) => unknown
  /** Buttons below the content. They stay visible while the content scrolls. */
  actions?: ReactNode
  /**
   * For a form that takes some work to fill in, such as with `useForm().isDirty`. The dialog then has a button to
   * cancel, and cannot be closed in another way until the changes are saved or discarded.
   */
  unsaved?: boolean
  /** The changes are being saved. */
  submitting?: boolean
  children: ReactNode
}

/** Content and actions of a `Modal`. */
export const ModalBody = (props: IModalBodyProps) => {
  const { onSubmit, actions, unsaved, submitting = false, children } = props

  const body = (
    <>
      <div className={`tumaet-ui-dialog-content ${classes.modalContent}`}>{children}</div>
      {unsaved === undefined ? (
        actions && <div className='tumaet-ui-dialog-footer'>{actions}</div>
      ) : (
        <SaveFooter unsaved={unsaved} submitting={submitting}>
          {actions}
        </SaveFooter>
      )}
    </>
  )

  return onSubmit ? (
    <form
      className={classes.modalForm}
      onSubmit={(event) => {
        event.preventDefault()
        // React passes events on from portals: a form around this dialog must not be submitted as well
        event.stopPropagation()
        void onSubmit(event)
      }}
    >
      {body}
    </form>
  ) : (
    body
  )
}

interface ISaveFooterProps {
  unsaved: boolean
  submitting: boolean
  children: ReactNode
}

/** The `SaveBar` of a dialog. It is always there, so that nothing moves with the first change. */
const SaveFooter = ({ unsaved, submitting, children }: ISaveFooterProps) => {
  const { close, isUnsaved } = use(ModalContext)

  // What is being saved does not keep anybody: a dialog closes on its own when that is done
  const isKept = unsaved && !submitting
  useUnsavedDialog(isKept)
  const { element, isWarning, text } = useLeaveWarning<HTMLDivElement>(isKept)

  useEffect(() => {
    isUnsaved.current = isKept
    return () => {
      isUnsaved.current = false
    }
  }, [isKept, isUnsaved])

  return (
    <div
      ref={element}
      data-unsaved={unsaved || undefined}
      data-warning={isWarning || undefined}
      className={classNames('tumaet-ui-dialog-footer', classes.saveFooter)}
    >
      <p role='status'>{unsaved && text}</p>
      <Button severity='secondary' variant='outlined' disabled={submitting} onClick={close}>
        {unsaved ? 'Discard' : 'Cancel'}
      </Button>
      {children}
    </div>
  )
}
