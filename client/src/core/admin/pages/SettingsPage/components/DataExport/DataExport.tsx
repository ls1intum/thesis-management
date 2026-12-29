import type { ComponentProps } from 'react'
import { useEffect, useState } from 'react'
import { Button, Tag } from '@tumaet/ui-react'
import LabeledItem from '@/core/components/LabeledItem/LabeledItem'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { Row } from '@/core/ui/Row'
import { Section } from '@/core/ui/Section'
import { Stack } from '@/core/ui/Stack'
import { downloadFile } from '@/core/utils/blob'
import { formatDateTime } from '@/core/utils/format'
import { showSimpleError, showSimpleSuccess } from '@/core/utils/notification'

interface DataExportStatus {
  id?: string
  state?: string
  createdAt?: string
  creationFinishedAt?: string
  downloadedAt?: string
  canRequest: boolean
  nextRequestDate?: string
}

const STATES: Record<
  string,
  { severity: ComponentProps<typeof Tag>['severity']; label: string } | undefined
> = {
  REQUESTED: { severity: 'info', label: 'Processing' },
  IN_CREATION: { severity: 'info', label: 'Processing' },
  EMAIL_SENT: { severity: 'success', label: 'Ready for download' },
  // Only the email about it failed
  EMAIL_FAILED: { severity: 'success', label: 'Ready for download' },
  DOWNLOADED: { severity: 'success', label: 'Downloaded' },
  DELETED: { severity: 'secondary', label: 'Expired' },
  DOWNLOADED_DELETED: { severity: 'secondary', label: 'Expired' },
  FAILED: { severity: 'danger', label: 'Failed' },
}

const DataExport = () => {
  const [status, setStatus] = useState<DataExportStatus | null>(null)
  const [loading, setLoading] = useState(false)
  const [requesting, setRequesting] = useState(false)
  const [downloading, setDownloading] = useState(false)

  const fetchStatus = async () => {
    setLoading(true)
    try {
      const response = await doRequest<DataExportStatus>('/v2/data-exports/status', {
        method: 'GET',
        requiresAuth: true,
      })
      if (response.ok) {
        setStatus(response.data)
      } else {
        showSimpleError(getApiResponseErrorMessage(response))
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void fetchStatus()
  }, [])

  const onRequest = async () => {
    setRequesting(true)
    try {
      const response = await doRequest<DataExportStatus>('/v2/data-exports', {
        method: 'POST',
        requiresAuth: true,
      })
      if (response.ok) {
        showSimpleSuccess('Data export requested. You will receive an email when it is ready.')
        await fetchStatus()
      } else if (response.status === 429) {
        showSimpleError('You can only request one data export per 7 days.')
        await fetchStatus()
      } else {
        showSimpleError(getApiResponseErrorMessage(response))
      }
    } finally {
      setRequesting(false)
    }
  }

  const onDownload = async () => {
    if (!status?.id) return
    setDownloading(true)
    try {
      const response = await doRequest<Blob>(`/v2/data-exports/${status.id}/download`, {
        method: 'GET',
        requiresAuth: true,
        responseType: 'blob',
      })
      if (response.ok) {
        downloadFile(new File([response.data], 'data_export.zip', { type: 'application/zip' }))
        await fetchStatus()
      } else {
        showSimpleError(getApiResponseErrorMessage(response))
      }
    } finally {
      setDownloading(false)
    }
  }

  const isDownloadable =
    status?.state === 'EMAIL_SENT' ||
    status?.state === 'EMAIL_FAILED' ||
    status?.state === 'DOWNLOADED'

  const isProcessing = status?.state === 'REQUESTED' || status?.state === 'IN_CREATION'

  const state = status?.state ? STATES[status.state] : undefined

  return (
    <Section title='Data export'>
      <Stack>
        <p>
          You can request an export of all your personal data stored in the system. This includes
          your profile information, applications, theses, and uploaded documents. The export is a
          ZIP file with structured JSON data and your uploaded files.
        </p>
        <p>
          Exports are processed overnight and you will receive an email when your export is ready.
          The download link is valid for 7 days. You can request a new export every 7 days.
        </p>

        {status?.state && (
          <Row gap='lg' align='start' wrap>
            <LabeledItem
              label='Latest export'
              value={
                <Tag severity={state?.severity ?? 'secondary'}>{state?.label ?? status.state}</Tag>
              }
            />
            {status.createdAt && (
              <LabeledItem label='Requested' value={formatDateTime(status.createdAt)} />
            )}
            {status.downloadedAt && (
              <LabeledItem label='Downloaded' value={formatDateTime(status.downloadedAt)} />
            )}
          </Row>
        )}
        {isProcessing && (
          <p>Your export is being processed. You will receive an email when it is ready.</p>
        )}
        {status?.state === 'FAILED' && (
          <p>The export could not be created. You can request a new export.</p>
        )}

        <Row wrap>
          {isDownloadable && (
            <Button onClick={() => void onDownload()} loading={downloading}>
              Download export
            </Button>
          )}
          <Button
            variant='outlined'
            severity='secondary'
            onClick={() => void onRequest()}
            loading={requesting}
            disabled={loading || !status?.canRequest || isProcessing}
          >
            Request data export
          </Button>
        </Row>

        {!status?.canRequest && status?.nextRequestDate && !isProcessing && (
          <p>Next export can be requested after {formatDateTime(status.nextRequestDate)}.</p>
        )}
      </Stack>
    </Section>
  )
}

export default DataExport
