import { useEffect, useState } from 'react'
import type { IApplication } from '@/core/application/requests/responses/application'
import { ApplicationState } from '@/core/application/requests/responses/application'
import { doRequest } from '@/core/requests/request'
import type { PaginationResponse } from '@/core/requests/responses/pagination'
import type { IInterviewProcess } from '@/interview/requests/responses/interview'

/** Address of the interviews that the student was added to, or of all interviews as long as it is not known. */
export const useInterviewsPath = (
  { state, topic }: IApplication,
  /** The interviews are known already if the student was just added to them. */
  knownProcessId: string | undefined,
) => {
  const topicTitle =
    state === ApplicationState.INTERVIEWING && !knownProcessId ? topic?.title : undefined
  const [found, setFound] = useState<IInterviewProcess>()

  useEffect(() => {
    if (!topicTitle) {
      return undefined
    }

    return doRequest<PaginationResponse<IInterviewProcess>>(
      '/v2/interview-process',
      { method: 'GET', requiresAuth: true, params: { searchQuery: topicTitle, limit: 50 } },
      (response) => {
        // The page with all interviews is good enough if this fails, or if topics share their title
        const matches = response.ok
          ? (response.data.content ?? []).filter((process) => process.topicTitle === topicTitle)
          : []
        setFound(matches.length === 1 ? matches[0] : undefined)
      },
    )
  }, [topicTitle])

  if (knownProcessId) {
    return `/interviews/${knownProcessId}`
  }
  return found && found.topicTitle === topicTitle
    ? `/interviews/${found.interviewProcessId}`
    : '/interviews'
}
