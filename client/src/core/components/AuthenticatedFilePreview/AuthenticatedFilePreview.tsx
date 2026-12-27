import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import { Button, Message, Skeleton } from '@tumaet/ui-react'
import { ArrowSquareOutIcon, ArrowsOutIcon, DownloadSimpleIcon } from '@phosphor-icons/react'
import { downloadFile } from '@/core/utils/blob'
import FilePreview from '@/core/components/FilePreview/FilePreview'
import { doRequest } from '@/core/requests/request'
import { Modal } from '@/core/ui/Modal'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import type { UploadFileType } from '@/core/config/types'
import { detectViewableMimeType, getAdjustedFileType } from '@/core/utils/file'
import classes from './AuthenticatedFilePreview.module.css'

interface IAuthenticatedFilePreviewProps {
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
  const [problem, setProblem] = useState<string>()
  const [fullScreen, setFullScreen] = useState(false)
  const file = preview?.file

  useEffect(() => {
    setPreview(undefined)
    setProblem(undefined)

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
            setProblem(getApiResponseErrorMessage(response))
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
    <div className={classes.preview}>
      {preview && (
        <FilePreview
          aspectRatio={aspectRatio}
          file={preview.file}
          type={preview.viewType}
          exactType
        />
      )}
      {!preview && !problem && (
        <div role='status' aria-label={`Loading ${filename}`} className={classes.loading}>
          <Skeleton height='100%' />
        </div>
      )}
      {problem && <Message severity='error'>{problem}</Message>}
      {preview && canEnlarge && (
        <Modal
          title={filename}
          size='full'
          opened={fullScreen}
          onClose={() => setFullScreen(false)}
        >
          <div className={classes.fullScreen}>
            <FilePreview file={preview.file} type={preview.viewType} exactType fill />
          </div>
        </Modal>
      )}
      {(allowDownload || actionButton || canEnlarge) && (
        <div className={classes.actions}>
          {actionButton}
          {canEnlarge && (
            <Button
              severity='secondary'
              variant='outlined'
              icon={<ArrowsOutIcon />}
              onClick={() => setFullScreen(true)}
            >
              Full screen
            </Button>
          )}
          {canEnlarge && (
            <Button
              severity='secondary'
              variant='outlined'
              icon={<ArrowSquareOutIcon />}
              onClick={openInNewTab}
            >
              Open in new tab
            </Button>
          )}
          {allowDownload && (
            <Button
              severity='secondary'
              variant='outlined'
              icon={<DownloadSimpleIcon />}
              disabled={!file}
              onClick={() => file && downloadFile(file)}
            >
              Download
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
