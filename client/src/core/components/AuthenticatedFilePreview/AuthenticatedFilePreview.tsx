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
import { detectViewableMimeType, getAdjustedFileType } from '@/core/utils/file'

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

  const [preview, setPreview] = useState<{ file: File; viewType: UploadFileType }>()
  const [fullScreen, setFullScreen] = useState(false)
  const file = preview?.file

  useEffect(() => {
    setPreview(undefined)

    if (url) {
      let cancelled = false
      const cancelRequest = doRequest<Blob>(
        url,
        {
          method: 'GET',
          requiresAuth: requiresAuth,
          responseType: 'blob',
        },
        (response) => {
          if (!response.ok) {
            showSimpleError(getApiResponseErrorMessage(response))
            return
          }
          // Show the document in the browser only if its content really is the PDF or image its
          // name promises. It is shown on our own origin, so an uploaded HTML or SVG file must
          // never be rendered; such files can only be downloaded.
          const expected = getAdjustedFileType(filename, type)
          void detectViewableMimeType(response.data).then((detected) => {
            if (cancelled) {
              return
            }
            const viewType: UploadFileType =
              expected === 'pdf' && detected === 'application/pdf'
                ? 'pdf'
                : expected === 'image' && detected?.startsWith('image/')
                  ? 'image'
                  : 'any'
            setPreview({
              file: new File([response.data], filename, {
                type: viewType === 'any' ? 'application/octet-stream' : detected,
              }),
              viewType,
            })
          })
        },
      )
      return () => {
        cancelled = true
        cancelRequest()
      }
    }
  }, [url, filename, type, requiresAuth])

  // Documents are hard to read in the small inline preview (#1469); offer a full-screen view and
  // the browser's own viewer in a new tab.
  const canEnlarge = preview !== undefined && preview.viewType !== 'any'

  const openInNewTab = () => {
    if (!file) {
      return
    }
    const objectUrl = URL.createObjectURL(file)
    // No 'noopener': Chrome partitions blob URLs, and a tab opened without an opener cannot
    // load them. The tab shows only content checked to be a PDF or raster image (see above).
    window.open(objectUrl, '_blank')
    // The new tab has loaded the document by then; release the memory afterwards.
    setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000)
  }

  return (
    <Stack>
      {preview && (
        <FilePreview
          aspectRatio={aspectRatio}
          file={preview.file}
          type={preview.viewType}
          exactType
        />
      )}
      {preview && canEnlarge && (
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
          <FilePreview file={preview.file} type={preview.viewType} exactType fill />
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
