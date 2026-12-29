import { useState } from 'react'
import type { ButtonProps } from '@tumaet/ui-react'
import { Button } from '@tumaet/ui-react'
import { doRequest } from '@/core/requests/request'
import { showSimpleError } from '@/core/utils/notification'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { downloadFile } from '@/core/utils/blob'

interface IAuthenticatedFileDownloadButtonProps extends Omit<ButtonProps, 'onClick' | 'type'> {
  url: string
  filename: string
}

export const AuthenticatedFileDownloadButton = (props: IAuthenticatedFileDownloadButtonProps) => {
  const { url, filename, ...buttonProps } = props

  const [loading, setLoading] = useState(false)

  const onDownload = async () => {
    setLoading(true)

    try {
      const response = await doRequest<Blob>(url, {
        method: 'GET',
        requiresAuth: true,
        responseType: 'blob',
      })

      if (response.ok) {
        downloadFile(new File([response.data], filename, { type: 'application/octet-stream' }))
      } else {
        showSimpleError(getApiResponseErrorMessage(response))
      }
    } finally {
      setLoading(false)
    }
  }

  return <Button {...buttonProps} loading={loading} onClick={() => void onDownload()} />
}
