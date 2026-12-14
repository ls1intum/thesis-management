import { AspectRatio, Box, Group, Text } from '@mantine/core'
import { useEffect, useMemo } from 'react'
import type { UploadFileType } from '@/core/config/types'
import { File } from '@phosphor-icons/react'
import { getAdjustedFileType } from '@/core/utils/file'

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

const FilePreview = (props: IFilePreviewProps) => {
  const { file, type, aspectRatio = 16 / 9, fill = false, exactType = false } = props

  const adjustedType = exactType ? type : getAdjustedFileType(file.name, type)

  const objectUrl = useMemo(() => URL.createObjectURL(file), [file])
  useEffect(() => () => URL.revokeObjectURL(objectUrl), [objectUrl])

  const url = adjustedType === 'pdf' && !fill ? `${objectUrl}#toolbar=0&navpanes=0` : objectUrl

  const content = (
    <>
      {adjustedType === 'pdf' && (
        <iframe
          title={file.name}
          style={{ border: 0, width: '100%', height: fill ? '100%' : undefined }}
          src={url}
        />
      )}
      {adjustedType === 'image' && (
        <img
          alt={file.name}
          src={url}
          style={fill ? { maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' } : undefined}
        />
      )}
      {adjustedType === 'any' && (
        <Group>
          <File />
          <Text>{file.name}</Text>
        </Group>
      )}
    </>
  )

  if (fill) {
    return (
      <Box h='100%' style={{ display: 'flex', justifyContent: 'center' }}>
        {content}
      </Box>
    )
  }

  if (adjustedType === 'pdf') {
    return (
      <Box
        data-testid='pdf-page-preview'
        style={{
          // As wide as the page fits, but never taller than the screen allows: then narrower,
          // so a whole page stays visible instead of being cut off.
          width: `min(100%, calc(${PDF_MAX_HEIGHT} * ${PDF_PAGE_RATIO}))`,
          aspectRatio: `${PDF_PAGE_RATIO}`,
          margin: '0 auto',
          display: 'flex',
        }}
      >
        <iframe title={file.name} style={{ border: 0, width: '100%', height: '100%' }} src={url} />
      </Box>
    )
  }

  return <AspectRatio ratio={aspectRatio}>{content}</AspectRatio>
}

export default FilePreview
