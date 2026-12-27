import { useState } from 'react'
import type { ButtonProps } from '@tumaet/ui-react'
import { Button } from '@tumaet/ui-react'
import { AuthenticatedFilePreview } from '@/core/components/AuthenticatedFilePreview/AuthenticatedFilePreview'
import type { UploadFileType } from '@/core/config/types'
import { Modal, ModalBody } from '@/core/ui/Modal'
import { getAdjustedFileType } from '@/core/utils/file'

interface IAuthenticatedFilePreviewButtonProps extends Omit<ButtonProps, 'onClick' | 'type'> {
  url: string
  filename: string
  type: UploadFileType
}

/** Shows a file in a dialog. Not rendered for files that the browser cannot show. */
export const AuthenticatedFilePreviewButton = (props: IAuthenticatedFilePreviewButtonProps) => {
  const { url, filename, type, ...buttonProps } = props

  const [opened, setOpened] = useState(false)

  if (getAdjustedFileType(filename, type) === 'any') {
    return null
  }

  return (
    <>
      <Button {...buttonProps} onClick={() => setOpened(true)} />
      <Modal title={filename} size='medium' opened={opened} onClose={() => setOpened(false)}>
        <ModalBody>
          <AuthenticatedFilePreview url={url} filename={filename} type={type} />
        </ModalBody>
      </Modal>
    </>
  )
}
