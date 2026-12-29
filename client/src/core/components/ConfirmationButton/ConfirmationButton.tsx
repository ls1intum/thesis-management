import type { ReactNode } from 'react'
import { useId, useState } from 'react'
import type { ButtonProps } from '@tumaet/ui-react'
import { Button } from '@tumaet/ui-react'
import { Modal, ModalBody } from '@/core/ui/Modal'

interface IConfirmationButtonProps extends Omit<ButtonProps, 'onClick' | 'type'> {
  confirmationTitle: string
  confirmationText: string
  confirmationAdditionalInformation?: ReactNode
  /** Text of the confirming button. Default: the text or name of the button itself. */
  confirmLabel?: string
  onClick?: () => unknown
}

/** Button that asks before it does something. */
const ConfirmationButton = ({
  confirmationTitle,
  confirmationText,
  confirmationAdditionalInformation,
  confirmLabel,
  onClick,
  children,
  ...buttonProps
}: IConfirmationButtonProps) => {
  const [opened, setOpened] = useState(false)
  const textId = useId()

  const label =
    confirmLabel ??
    (typeof children === 'string' ? children : (buttonProps['aria-label'] ?? 'Confirm'))

  return (
    <>
      <Button
        {...buttonProps}
        onClick={(event) => {
          // A clickable row around the button must not open as well
          event.stopPropagation()
          setOpened(true)
        }}
      >
        {children}
      </Button>
      <Modal
        title={confirmationTitle}
        opened={opened}
        onClose={() => setOpened(false)}
        role='alertdialog'
        describedBy={textId}
      >
        <ModalBody
          actions={
            <>
              <Button severity='secondary' variant='outlined' onClick={() => setOpened(false)}>
                Cancel
              </Button>
              <Button
                severity={buttonProps.severity}
                onClick={() => {
                  setOpened(false)
                  onClick?.()
                }}
              >
                {label}
              </Button>
            </>
          }
        >
          <p id={textId}>{confirmationText}</p>
          {confirmationAdditionalInformation}
        </ModalBody>
      </Modal>
    </>
  )
}

export default ConfirmationButton
