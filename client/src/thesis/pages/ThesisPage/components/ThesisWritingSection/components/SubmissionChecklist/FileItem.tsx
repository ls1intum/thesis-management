import { CheckIcon, DownloadSimple, Eye, FileTextIcon, UploadSimple } from '@phosphor-icons/react'
import { AuthenticatedFileDownloadButton } from '@/core/components/AuthenticatedFileDownloadButton/AuthenticatedFileDownloadButton'
import { AuthenticatedFilePreviewButton } from '@/core/components/AuthenticatedFilePreviewButton/AuthenticatedFilePreviewButton'
import { UploadFileButton } from '@/core/components/UploadFileButton/UploadFileButton'
import { getAdjustedFileType } from '@/core/utils/file'
import { formatDateTime, formatThesisFilename } from '@/core/utils/format'
import type { IThesisFile } from '@/thesis/pages/ThesisPage/components/ThesisWritingSection/thesisFiles'
import type { IThesis } from '@/thesis/requests/responses/thesis'
import classes from './SubmissionChecklist.module.css'

const MAX_FILE_SIZE = 25 * 1024 * 1024

interface IFileItemProps {
  thesis: IThesis
  file: IThesisFile
  /** Not given if the user must not upload files. */
  onUpload?: (type: string, file: File) => unknown
}

/** Says whether a file is there, with the buttons to open, download, upload and replace it. */
const FileItem = ({ thesis, file, onUpload }: IFileItemProps) => {
  const { type, label, description, accept, required } = file
  const current = file.versions.at(0)

  return (
    <li className={classes.item}>
      <span aria-hidden className={classes.icon} data-uploaded={current ? true : undefined}>
        {current ? <CheckIcon weight='bold' /> : <FileTextIcon />}
      </span>
      <div className={classes.text}>
        <div className={classes.name}>{description}</div>
        <div className={classes.state}>
          {current
            ? `Version ${current.version}, uploaded ${formatDateTime(current.uploadedAt)}`
            : required
              ? 'Required, not uploaded yet'
              : 'Optional'}
        </div>
      </div>
      <div className={classes.actions}>
        {current && (
          <FileButton
            url={`/v2/theses/${thesis.thesisId}/files/${current.fileId}`}
            filename={formatThesisFilename(thesis, label, current.filename, 0)}
            type={accept}
            label={label}
          />
        )}
        {onUpload && (
          <UploadFileButton
            size='small'
            variant={current ? 'text' : 'outlined'}
            severity={current || !required ? 'secondary' : undefined}
            icon={<UploadSimple />}
            aria-label={current ? `New version of ${label}` : `Upload ${label}`}
            onUpload={(upload) => onUpload(type, upload)}
            maxSize={MAX_FILE_SIZE}
            accept={accept}
          >
            {/* The dialog takes its title from the name of the button, which says which file it is */}
            <>{current ? 'New version' : 'Upload'}</>
          </UploadFileButton>
        )}
      </div>
    </li>
  )
}

interface IFileButtonProps {
  url: string
  filename: string
  type: IThesisFile['accept']
  label: string
}

/** Opens the file. One that the browser cannot show is downloaded. */
const FileButton = ({ url, filename, type, label }: IFileButtonProps) =>
  getAdjustedFileType(filename, type) === 'any' ? (
    <AuthenticatedFileDownloadButton
      url={url}
      filename={filename}
      size='small'
      variant='outlined'
      severity='secondary'
      icon={<DownloadSimple />}
      aria-label={`Download ${label}`}
    >
      Download
    </AuthenticatedFileDownloadButton>
  ) : (
    <AuthenticatedFilePreviewButton
      url={url}
      filename={filename}
      type={type}
      size='small'
      variant='outlined'
      severity='secondary'
      icon={<Eye />}
      aria-label={`Open ${label}`}
    >
      Open
    </AuthenticatedFilePreviewButton>
  )

export default FileItem
