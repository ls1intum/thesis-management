import { useState } from 'react'
import JSZip from 'jszip'
import { GLOBAL_CONFIG } from '@/core/config/global'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import type { PaginationResponse } from '@/core/requests/responses/pagination'
import { downloadFile } from '@/core/utils/blob'
import { formatThesisFilename } from '@/core/utils/format'
import { showSimpleError } from '@/core/utils/notification'
import { useLoadedThesisContext } from '@/thesis/providers/ThesisProvider/hooks'
import type { IThesis, IThesisComment } from '@/thesis/requests/responses/thesis'

/** The latest version of every document. */
const filesOf = (thesis: IThesis) => {
  const data: Array<{
    url: string
    filename: string
  }> = []

  const proposals = thesis.proposals ?? []
  if (proposals.length > 0) {
    data.push({
      url: `/v2/theses/${thesis.thesisId}/proposal/${proposals[0].proposalId}`,
      filename: formatThesisFilename(thesis, 'Proposal', proposals[0].filename, 0),
    })
  }

  const thesisFiles = thesis.files ?? []
  const thesisFile = thesisFiles.find((file) => file.type === 'THESIS')

  if (thesisFile) {
    data.push({
      url: `/v2/theses/${thesis.thesisId}/files/${thesisFile.fileId}`,
      filename: formatThesisFilename(thesis, 'Thesis', thesisFile.filename, 0),
    })
  }

  for (const [key, value] of Object.entries(GLOBAL_CONFIG.thesis_files)) {
    const file = thesisFiles.find((row) => row.type === key)

    if (file) {
      data.push({
        url: `/v2/theses/${thesis.thesisId}/files/${file.fileId}`,
        filename: formatThesisFilename(thesis, value.label, file.filename, 0),
      })
    }
  }

  if (thesis.assessment) {
    data.push({
      url: `/v2/theses/${thesis.thesisId}/assessment`,
      filename: formatThesisFilename(thesis, 'Assessment', 'assessment.pdf', 0),
    })
  }

  return data
}

/** The name itself, or with a number if the ZIP has a file with this name already, such as `notes (2).pdf`. */
const findFreeName = (zip: JSZip, filename: string) => {
  const dot = filename.lastIndexOf('.')
  const [name, extension] = dot > 0 ? [filename.slice(0, dot), filename.slice(dot)] : [filename, '']
  let free = filename
  for (let number = 2; zip.file(free); number++) {
    free = `${name} (${number})${extension}`
  }
  return free
}

/** Saves the documents of the thesis and the files of its comments as one ZIP file. */
export const useDownloadAllFiles = (): [boolean, () => Promise<void>] => {
  const { thesis, access } = useLoadedThesisContext()

  const [loading, setLoading] = useState(false)

  const download = async () => {
    setLoading(true)

    try {
      const zip = new JSZip()

      const fileRequests = filesOf(thesis).map((item) => ({ ...item, zip }))

      const commentsZip = zip.folder('comments')
      const commentTypes = access.supervisor ? ['THESIS', 'SUPERVISOR'] : ['THESIS']

      for (const commentType of commentTypes) {
        const response = await doRequest<PaginationResponse<IThesisComment>>(
          `/v2/theses/${thesis.thesisId}/comments`,
          {
            method: 'GET',
            requiresAuth: true,
            params: {
              page: 0,
              limit: 1000,
              commentType,
            },
          },
        )

        if (response.ok) {
          for (const comment of response.data.content ?? []) {
            if (!comment.uploadName || !commentsZip) {
              continue
            }

            fileRequests.push({
              url: `/v2/theses/${thesis.thesisId}/comments/${comment.commentId}/file`,
              filename: comment.uploadName,
              zip: commentsZip,
            })
          }
        } else {
          return showSimpleError(getApiResponseErrorMessage(response))
        }
      }

      for (const item of fileRequests) {
        const response = await doRequest<Blob>(item.url, {
          method: 'GET',
          requiresAuth: true,
          responseType: 'blob',
        })

        if (response.ok) {
          const file = new File([response.data], item.filename, {
            type: 'application/octet-stream',
          })

          item.zip.file(findFreeName(item.zip, item.filename), file)
        } else {
          return showSimpleError(getApiResponseErrorMessage(response))
        }
      }

      const zipFile = new File(
        [await zip.generateAsync({ type: 'blob' })],
        formatThesisFilename(thesis, '', 'files.zip', 0),
      )

      downloadFile(zipFile)
    } finally {
      setLoading(false)
    }
  }

  return [loading, download]
}
