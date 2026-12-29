import type { CSSProperties } from 'react'
import { useEffect, useMemo } from 'react'
import { FileIcon } from '@phosphor-icons/react'
import type { UploadFileType } from '@/core/config/types'
import { getAdjustedFileType } from '@/core/utils/file'
import classes from './FilePreview.module.css'

interface IFilePreviewProps {
  file: File
  type: UploadFileType
  // Shape of image previews. PDF previews are page-shaped (see PDF_PAGE_RATIO).
  aspectRatio?: number
  // Fill the parent's height instead of keeping an aspect ratio, and show the PDF viewer's own
  // toolbar (zoom, page navigation). Used by the full-screen view.
  fill?: boolean
  // Use type as given instead of guessing it from the file name, for files whose content was
  // checked (AuthenticatedFilePreview).
  exactType?: boolean
}

// A4 portrait. PDF previews used to be wide and short boxes (16:6 to 16:9) that showed only a strip
// of the first page (#699); a page-shaped box shows a whole page at the viewer's fit-to-width zoom.
const PDF_PAGE_RATIO = 1 / Math.SQRT2
// Keep the whole page on screen: below the header and the preview's buttons.
const PDF_MAX_HEIGHT = 'calc(100dvh - 220px)'

const pdfPageStyle: CSSProperties = {
  // As wide as the page fits, but never taller than the screen allows: then narrower,
  // so a whole page stays visible instead of being cut off.
  width: `min(100%, calc(${PDF_MAX_HEIGHT} * ${PDF_PAGE_RATIO}))`,
  aspectRatio: `${PDF_PAGE_RATIO}`,
}

const FilePreview = (props: IFilePreviewProps) => {
  const { file, type, aspectRatio = 16 / 9, fill = false, exactType = false } = props

  const adjustedType = exactType ? type : getAdjustedFileType(file.name, type)

  const objectUrl = useMemo(() => URL.createObjectURL(file), [file])
  useEffect(() => () => URL.revokeObjectURL(objectUrl), [objectUrl])

  if (adjustedType === 'pdf') {
    return fill ? (
      <iframe title={file.name} className={classes.fill} src={objectUrl} />
    ) : (
      <div data-testid='pdf-page-preview' className={classes.page} style={pdfPageStyle}>
        <iframe title={file.name} src={`${objectUrl}#toolbar=0&navpanes=0`} />
      </div>
    )
  }

  if (adjustedType === 'image') {
    return (
      <img
        alt={file.name}
        className={fill ? classes.fill : classes.image}
        style={fill ? undefined : { aspectRatio }}
        src={objectUrl}
      />
    )
  }

  return (
    <div className={classes.name}>
      <FileIcon aria-hidden='true' />
      <span>{file.name}</span>
    </div>
  )
}

export default FilePreview
