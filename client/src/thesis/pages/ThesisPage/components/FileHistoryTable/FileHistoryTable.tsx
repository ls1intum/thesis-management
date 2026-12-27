import { useState } from 'react'
import { DownloadSimple, Eye, Trash } from '@phosphor-icons/react'
import { AuthenticatedFileDownloadButton } from '@/core/components/AuthenticatedFileDownloadButton/AuthenticatedFileDownloadButton'
import { AuthenticatedFilePreviewButton } from '@/core/components/AuthenticatedFilePreviewButton/AuthenticatedFilePreviewButton'
import ConfirmationButton from '@/core/components/ConfirmationButton/ConfirmationButton'
import type { UploadFileType } from '@/core/config/types'
import { Disclosure } from '@/core/ui/Disclosure'
import { ListTable } from '@/core/ui/ListTable'
import { Person } from '@/core/ui/Person'
import { Row } from '@/core/ui/Row'
import type { IMinimalUser } from '@/core/user/requests/responses/user'
import { formatDateTime } from '@/core/utils/format'

interface IFileVersion {
  name: string
  type: UploadFileType
  url: string
  filename: string
  uploadedAt: string
  uploadedBy: IMinimalUser
  onDelete?: () => PromiseLike<unknown>
}

interface IFileHistoryTableProps {
  data: IFileVersion[]
}

/** All versions of the uploaded files, the newest first. It belongs into a flush `Section`. */
const FileHistoryTable = ({ data }: IFileHistoryTableProps) =>
  data.length > 0 && (
    <Disclosure
      plain
      title='File history'
      meta={data.length === 1 ? '1 upload' : `${data.length} uploads`}
    >
      <ListTable
        label='File history'
        rows={data}
        rowKey={(row) => row.url}
        columns={[
          { key: 'name', title: 'File', render: (row) => row.name },
          {
            key: 'uploadedBy',
            title: 'Uploaded by',
            render: (row) => <Person user={row.uploadedBy} />,
          },
          {
            key: 'uploadedAt',
            title: 'Uploaded',
            nowrap: true,
            render: (row) => formatDateTime(row.uploadedAt),
          },
          { key: 'actions', title: 'Actions', render: (row) => <FileActions file={row} /> },
        ]}
      />
    </Disclosure>
  )

const FileActions = ({ file }: { file: IFileVersion }) => {
  const { name, type, url, filename, onDelete } = file

  const [deleting, setDeleting] = useState(false)

  const deleteFile = async () => {
    setDeleting(true)

    try {
      await onDelete?.()
    } finally {
      setDeleting(false)
    }
  }

  return (
    <Row gap='xs'>
      <AuthenticatedFilePreviewButton
        url={url}
        filename={filename}
        type={type}
        severity='secondary'
        variant='text'
        size='small'
        icon={<Eye />}
        aria-label={`Show ${name}`}
      />
      <AuthenticatedFileDownloadButton
        url={url}
        filename={filename}
        severity='secondary'
        variant='text'
        size='small'
        icon={<DownloadSimple />}
        aria-label={`Download ${name}`}
      />
      {onDelete && (
        <ConfirmationButton
          severity='danger'
          variant='text'
          size='small'
          icon={<Trash />}
          aria-label={`Delete ${name}`}
          confirmationTitle='Delete file?'
          confirmationText={`${name} will be removed permanently.`}
          confirmLabel='Delete file'
          loading={deleting}
          onClick={() => void deleteFile()}
        />
      )}
    </Row>
  )
}

export default FileHistoryTable
