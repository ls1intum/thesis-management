import { useState } from 'react'
import type { ButtonProps } from '@tumaet/ui-react'
import { Button } from '@tumaet/ui-react'
import type { UploadFileType } from '@/core/config/types'
import UploadArea from '@/core/components/UploadArea/UploadArea'
import { Modal, ModalBody } from '@/core/ui/Modal'

interface IUploadDialogProps {
  /** Return or resolve to `false` when the upload failed. The dialog and the file stay then. */
  onUpload: (file: File) => unknown
  maxSize: number
  accept: UploadFileType
  /** Text of the button that starts the upload. */
  confirmLabel?: string
}

interface IUploadFileButtonProps
  extends IUploadDialogProps, Omit<ButtonProps, 'onClick' | 'type' | 'accept'> {}

const UploadDialogBody = ({
  onUpload,
  maxSize,
  accept,
  confirmLabel = 'Upload',
  onClose,
}: IUploadDialogProps & { onClose: () => void }) => {
  const [file, setFile] = useState<File>()
  const [loading, setLoading] = useState(false)

  const handleUpload = async () => {
    if (!file) return
    setLoading(true)
    try {
      if ((await onUpload(file)) !== false) {
        onClose()
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <ModalBody
      actions={
        <>
          <Button severity='secondary' variant='outlined' onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={!file} loading={loading} onClick={() => void handleUpload()}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <UploadArea value={file} onChange={setFile} maxSize={maxSize} accept={accept} />
    </ModalBody>
  )
}

/** Button that opens a dialog to choose and upload one file. Its text or name is the title of the dialog. */
export const UploadFileButton = (props: IUploadFileButtonProps) => {
  const { onUpload, maxSize, accept, confirmLabel, children, ...buttonProps } = props

  const [opened, setOpened] = useState(false)
  const title =
    typeof children === 'string' ? children : (buttonProps['aria-label'] ?? 'Upload file')

  return (
    <>
      <Button {...buttonProps} onClick={() => setOpened(true)}>
        {children}
      </Button>
      <Modal title={title} opened={opened} onClose={() => setOpened(false)}>
        <UploadDialogBody
          onUpload={onUpload}
          maxSize={maxSize}
          accept={accept}
          confirmLabel={confirmLabel}
          onClose={() => setOpened(false)}
        />
      </Modal>
    </>
  )
}
