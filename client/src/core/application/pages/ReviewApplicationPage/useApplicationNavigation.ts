import { useEffect, useEffectEvent, useState } from 'react'
import { useApplicationsContext } from '@/core/application/providers/ApplicationsProvider/hooks'
import type { IApplication } from '@/core/application/requests/responses/application'
import type { PaginationResponse } from '@/core/requests/responses/pagination'
import { shouldIgnoreArrowKey } from './keyNavigationFilter'

interface IOpening {
  which: 'first' | 'last'
  /** The page that was left. Another one means that the next page is loaded. */
  leaving: PaginationResponse<IApplication> | undefined
}

/** Ways from the selected application to its neighbours in the list, also over the borders of a page. */
export const useApplicationNavigation = (
  selected: IApplication | undefined,
  onSelect: (application: IApplication) => void,
) => {
  const { applications, page, setPage, limit } = useApplicationsContext()
  /** Application that opens as soon as another page of the list is loaded. */
  const [opening, setOpening] = useState<IOpening>()

  const content = applications?.content ?? []
  const index = content.findIndex((x) => x.applicationId === selected?.applicationId)

  const openPage = (nextPage: number, which: IOpening['which'] = 'first') => {
    setOpening({ which, leaving: applications })
    setPage(nextPage)
  }

  const goTo = (step: 1 | -1) => {
    if (!applications) {
      return
    }

    const neighbour = content[index + step]
    if (neighbour) {
      onSelect(neighbour)
    } else if (step === 1 && !applications.last) {
      openPage(page + 1)
    } else if (step === -1 && page > 0) {
      openPage(page - 1, 'last')
    }
  }

  const openAfterLoading = useEffectEvent(() => {
    if (!opening || !applications || applications === opening.leaving) {
      return
    }

    const target = opening.which === 'first' ? content[0] : content[content.length - 1]
    setOpening(undefined)
    if (target) {
      onSelect(target)
    }
  })

  useEffect(() => {
    openAfterLoading()
  }, [applications])

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if ((event.key === 'ArrowRight' || event.key === 'ArrowLeft') && !shouldIgnoreArrowKey(event)) {
      goTo(event.key === 'ArrowRight' ? 1 : -1)
    }
  })

  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKeyDown(event)
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [])

  return {
    /** Starts at 1. Missing if the selected application is not in the list. */
    position: index >= 0 ? page * limit + index + 1 : undefined,
    total: applications?.totalElements ?? 0,
    hasPrevious: Boolean(applications) && (index > 0 || page > 0),
    hasNext: Boolean(applications) && (index + 1 < content.length || applications?.last === false),
    goToPrevious: () => goTo(-1),
    goToNext: () => goTo(1),
    /** Shows another page of the list and opens its first application. */
    openPage: (nextPage: number) => openPage(nextPage),
  }
}
