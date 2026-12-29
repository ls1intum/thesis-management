import type { PropsWithChildren } from 'react'
import { useEffect, useMemo, useState } from 'react'
import type { IThesis, IThesisComment } from '@/thesis/requests/responses/thesis'
import type { IThesisCommentsContext } from '@/thesis/providers/ThesisCommentsProvider/context'
import { ThesisCommentsContext } from '@/thesis/providers/ThesisCommentsProvider/context'
import type { PaginationResponse } from '@/core/requests/responses/pagination'
import { doRequest } from '@/core/requests/request'
import { showSimpleError } from '@/core/utils/notification'
import { getApiResponseErrorMessage } from '@/core/requests/handler'

interface IThesisCommentsProviderProps {
  thesis: IThesis
  commentType: 'THESIS' | 'SUPERVISOR'
  limit: number
}

const ThesisCommentsProvider = (props: PropsWithChildren<IThesisCommentsProviderProps>) => {
  const { children, thesis, commentType, limit } = props

  const [submitting, setSubmitting] = useState(false)
  const [page, setPage] = useState(0)
  const [comments, setComments] = useState<PaginationResponse<IThesisComment>>()
  const [hasFailed, setHasFailed] = useState(false)
  const [attempts, setAttempts] = useState(1)

  useEffect(() => {
    setComments(undefined)
    setHasFailed(false)

    return doRequest<PaginationResponse<IThesisComment>>(
      `/v2/theses/${thesis.thesisId}/comments`,
      {
        method: 'GET',
        requiresAuth: true,
        params: {
          page,
          limit,
          commentType,
        },
      },
      (res) => {
        if (res.ok) {
          setComments({
            ...res.data,
            content: (res.data.content ?? []).reverse(),
          })
        } else {
          showSimpleError(getApiResponseErrorMessage(res))
          setHasFailed(true)
        }
      },
    )
  }, [thesis.thesisId, commentType, page, limit, attempts])

  const contextState = useMemo<IThesisCommentsContext>(() => {
    return {
      thesis,
      comments,
      hasFailed,
      onRetry: () => setAttempts((count) => count + 1),
      posting: submitting,
      limit,
      page,
      setPage,
      postComment: async (message: string, file: File | undefined) => {
        setSubmitting(true)

        try {
          const formData = new FormData()
          formData.append(
            'data',
            new Blob(
              [
                JSON.stringify({
                  message,
                  commentType,
                }),
              ],
              { type: 'application/json' },
            ),
          )

          if (file) {
            formData.append('file', file)
          }

          const response = await doRequest<IThesisComment>(
            `/v2/theses/${thesis.thesisId}/comments`,
            {
              method: 'POST',
              requiresAuth: true,
              formData,
            },
          )

          if (response.ok) {
            setComments((prev) => {
              if (!prev) {
                return prev
              }

              if (prev.pageNumber > 0) {
                return prev
              }

              return {
                ...prev,
                content: [...(prev.content ?? []), response.data].slice(-limit),
                totalElements: prev.totalElements + 1,
                totalPages: Math.ceil((prev.totalElements + 1) / limit),
              }
            })
          } else {
            showSimpleError(getApiResponseErrorMessage(response))
          }

          return response.ok
        } finally {
          setSubmitting(false)
        }
      },
      deleteComment: async (comment: IThesisComment) => {
        const response = await doRequest(
          `/v2/theses/${thesis.thesisId}/comments/${comment.commentId}`,
          {
            method: 'DELETE',
            requiresAuth: true,
          },
        )

        if (response.ok && page > 0 && comments?.content?.length === 1) {
          // The page is empty now
          setPage(page - 1)
        } else if (response.ok) {
          setComments((prev) => {
            if (!prev) {
              return prev
            }

            return {
              ...prev,
              content: (prev.content ?? []).filter((c) => c.commentId !== comment.commentId),
              totalElements: prev.totalElements - 1,
              totalPages: Math.ceil((prev.totalElements - 1) / limit),
            }
          })
        } else {
          showSimpleError(getApiResponseErrorMessage(response))
        }
      },
    }
  }, [thesis, comments, hasFailed, submitting, commentType, limit, page])

  return (
    <ThesisCommentsContext value={contextState} key={thesis.thesisId}>
      {children}
    </ThesisCommentsContext>
  )
}

export default ThesisCommentsProvider
