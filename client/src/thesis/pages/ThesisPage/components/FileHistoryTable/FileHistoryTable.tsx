import type { IMinimalUser } from '@/core/user/requests/responses/user'
import type { UploadFileType } from '@/core/config/types'
import { Center, Group, Input, Table, Text } from '@mantine/core'
import { formatDateTime } from '@/core/utils/format'
import { AuthenticatedFilePreviewButton } from '@/core/components/AuthenticatedFilePreviewButton/AuthenticatedFilePreviewButton'
import { DownloadSimple, Eye, Trash } from '@phosphor-icons/react'
import { AuthenticatedFileDownloadButton } from '@/core/components/AuthenticatedFileDownloadButton/AuthenticatedFileDownloadButton'
import ConfirmationButton from '@/core/components/ConfirmationButton/ConfirmationButton'
import { Person } from '@/core/ui/Person'
import { useState } from 'react'

interface IFileHistoryTableProps {
  data: Array<{
    name: string
    type: UploadFileType
    url: string
    filename: string
    uploadedAt: string
    uploadedBy: IMinimalUser
    onDelete?: () => PromiseLike<unknown>
  }>
}

const FileHistoryTable = (props: IFileHistoryTableProps) => {
  const { data } = props

  const [loading, setLoading] = useState(false)

  if (data.length === 0) {
    return null
  }

  const onDelete = async (row: IFileHistoryTableProps['data'][number]) => {
    setLoading(true)

    try {
      await row.onDelete?.()
    } finally {
      setLoading(false)
    }
  }

  return (
    <Input.Wrapper label='File Upload History'>
      <Table.ScrollContainer minWidth={800}>
        <Table>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>File</Table.Th>
              <Table.Th>Uploaded By</Table.Th>
              <Table.Th>Uploaded At</Table.Th>
              <Table.Th ta='center'>Actions</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {data.map((row) => (
              <Table.Tr key={row.url}>
                <Table.Td>
                  <Text>{row.name}</Text>
                </Table.Td>
                <Table.Td width={200}>
                  <Person user={row.uploadedBy} />
                </Table.Td>
                <Table.Td width={170}>
                  <Text>{formatDateTime(row.uploadedAt)}</Text>
                </Table.Td>
                <Table.Td width={220}>
                  <Center>
                    <Group gap='xs'>
                      <AuthenticatedFilePreviewButton
                        url={row.url}
                        filename={row.filename}
                        type={row.type}
                        severity='secondary'
                        variant='text'
                        size='small'
                        icon={<Eye />}
                        aria-label={`Show ${row.name}`}
                      />
                      <AuthenticatedFileDownloadButton
                        url={row.url}
                        filename={row.filename}
                        severity='secondary'
                        variant='text'
                        size='small'
                        icon={<DownloadSimple />}
                        aria-label={`Download ${row.name}`}
                      />
                      {row.onDelete && (
                        <ConfirmationButton
                          severity='danger'
                          variant='text'
                          size='small'
                          icon={<Trash />}
                          aria-label={`Delete ${row.name}`}
                          confirmationTitle='Delete file?'
                          confirmationText={`${row.name} will be removed permanently.`}
                          loading={loading}
                          onClick={() => void onDelete(row)}
                        />
                      )}
                    </Group>
                  </Center>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
    </Input.Wrapper>
  )
}

export default FileHistoryTable
