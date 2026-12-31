import { useEffect, useMemo, useState } from 'react'
import { useAuthenticationContext, useUser } from '@/core/hooks/authentication'
import { doRequest } from '@/core/requests/request'
import type { PaginationResponse } from '@/core/requests/responses/pagination'
import type { IThesisOverview } from '@/thesis/requests/responses/thesis'
import { ThesisState } from '@/thesis/requests/responses/thesis'
import { canCreatePresentation, hasStudentAccess, isThesisClosed } from '@/thesis/utils/thesis'

/** The server does not return more at once. */
const PAGE_SIZE = 500

const OPEN_STATES = Object.values(ThesisState).filter((state) => !isThesisClosed({ state }))

/** All open theses of the user, of everybody for admins. `undefined` if some of them could not be loaded. */
const loadOpenTheses = async (controller: AbortController) => {
  const theses: IThesisOverview[] = []

  for (let page = 0, totalPages = 1; page < totalPages; page++) {
    // One after the other: only the answer says whether there is another page
    const response = await doRequest<PaginationResponse<IThesisOverview>>('/v2/theses', {
      method: 'GET',
      requiresAuth: true,
      params: {
        fetchAll: false,
        state: OPEN_STATES.join(','),
        page,
        limit: PAGE_SIZE,
        // No two theses have the same ID, so none is missing between two pages
        sortBy: 'id',
        sortOrder: 'asc',
      },
      controller,
    })

    if (!response.ok) {
      return undefined
    }
    theses.push(...(response.data.content ?? []))
    totalPages = response.data.totalPages ?? 0
  }

  return theses
}

/**
 * The theses for which the user may create the draft of a presentation, by title. Empty while they are loading, and
 * also if that fails: the thesis page offers the same, so this is no reason for an error message.
 */
export const useThesesForPresentation = () => {
  const { researchGroups } = useAuthenticationContext()
  const user = useUser()
  const userId = user?.userId
  const [theses, setTheses] = useState<IThesisOverview[]>()

  useEffect(() => {
    if (!userId) {
      return undefined
    }

    const controller = new AbortController()
    void loadOpenTheses(controller).then((loaded) => {
      if (!controller.signal.aborted) {
        setTheses(loaded)
      }
    })
    return () => controller.abort()
  }, [userId])

  return useMemo(
    () =>
      (theses ?? [])
        .filter((thesis) =>
          canCreatePresentation(
            // The group of the thesis does not say whether it uses presentations
            {
              ...thesis,
              researchGroup: researchGroups.find(({ id }) => id === thesis.researchGroup?.id),
            },
            { student: hasStudentAccess(thesis, user) },
          ),
        )
        .sort((a, b) => a.title.localeCompare(b.title)),
    [theses, researchGroups, user],
  )
}
