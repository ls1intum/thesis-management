import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import { Button, Center, Group, Modal, Stack, type BoxProps } from '@mantine/core'
import { ArrowSquareOut, ArrowsOut } from '@phosphor-icons/react'
import { downloadFile } from '@/core/utils/blob'
import FilePreview from '@/core/components/FilePreview/FilePreview'
import { doRequest } from '@/core/requests/request'
import { showSimpleError } from '@/core/utils/notification'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import type { UploadFileType } from '@/core/config/types'
import { getAdjustedFileType } from '@/core/utils/file'

interface IAuthenticatedFilePreviewProps extends BoxProps {
  url: string
  filename: string
  type: UploadFileType
  actionButton?: ReactNode
  aspectRatio?: number
  allowDownload?: boolean
  requiresAuth?: boolean
}

export const AuthenticatedFilePreview = (props: IAuthenticatedFilePreviewProps) => {
  const {
    url,
    filename,
    type,
    actionButton,
    aspectRatio = 16 / 9,
    allowDownload = true,
    requiresAuth = true,
  } = props

  const [file, setFile] = useState<File>()
  const [fullScreen, setFullScreen] = useState(false)

  useEffect(() => {
    setFile(undefined)

    if (url) {
      return doRequest<Blob>(
        url,
        {
          method: 'GET',
          requiresAuth: requiresAuth,
          responseType: 'blob',
        },
        (response) => {
          if (response.ok) {
            const mimeType: Record<UploadFileType, string> = {
              pdf: 'application/pdf',
              // image does not need to be a png but it will work in browser anyway.
              image: 'image/png',
              any: 'application/octet-stream',
            }

            setFile(
              new File([response.data], filename, {
                type: mimeType[getAdjustedFileType(filename, type)],
              }),
            )
          } else {
            showSimpleError(getApiResponseErrorMessage(response))
          }
        },
      )
    }
  }, [url, filename, type, requiresAuth])

  // Documents are hard to read in the small inline preview (#1469); offer a full-screen view and
  // the browser's own viewer in a new tab.
  const canEnlarge = file !== undefined && getAdjustedFileType(filename, type) !== 'any'

  const openInNewTab = () => {
    if (!file) {
      return
    }
    const objectUrl = URL.createObjectURL(file)
    // No 'noopener': Chrome partitions blob URLs, and a tab opened without an opener cannot
    // load them. The document is our own same-origin PDF or image.
    window.open(objectUrl, '_blank')
    // The new tab has loaded the document by then; release the memory afterwards.
    setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000)
  }

  return (
    <Stack>
      {file && <FilePreview aspectRatio={aspectRatio} file={file} type={type} />}
      {file && canEnlarge && (
        <Modal
          opened={fullScreen}
          onClose={() => setFullScreen(false)}
          title={filename}
          fullScreen
          styles={{
            content: { display: 'flex', flexDirection: 'column' },
            body: { flex: 1, minHeight: 0 },
          }}
        >
          <FilePreview file={file} type={type} fill />
        </Modal>
      )}
      {(allowDownload || actionButton || canEnlarge) && (
        <Center>
          <Group>
            {actionButton}
            {canEnlarge && (
              <Button
                variant='outline'
                leftSection={<ArrowsOut size={16} />}
                onClick={() => setFullScreen(true)}
              >
                Full screen
              </Button>
            )}
            {canEnlarge && (
              <Button
                variant='outline'
                leftSection={<ArrowSquareOut size={16} />}
                onClick={openInNewTab}
              >
                Open in new tab
              </Button>
            )}
            {allowDownload && (
              <Button variant='outline' onClick={() => file && downloadFile(file)}>
                Download
              </Button>
            )}
          </Group>
        </Center>
      )}
    </Stack>
  )
}
