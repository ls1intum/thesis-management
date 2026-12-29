import type { RefObject } from 'react'
import { useEffect, useEffectEvent, useState } from 'react'
import { useApplicationsContext } from '@/core/application/providers/ApplicationsProvider/hooks'
import type { IApplication } from '@/core/application/requests/responses/application'
import { isDialogOpen, shouldIgnoreArrowKey } from './keyNavigationFilter'

interface IOpening {
  which: 'first' | 'last'
  /** Application that was selected when the page changed. */
  leaving: string | undefined
}

const STEPS: Partial<Record<string, 1 | -1>> = {
  ArrowLeft: -1,
  ArrowUp: -1,
  ArrowRight: 1,
  ArrowDown: 1,
}

/** Ways from the selected application to its neighbours in the list, also over the borders of a page. */
export const useApplicationNavigation = (
  selected: IApplication | undefined,
  onSelect: (application: IApplication) => void,
  list: RefObject<HTMLElement | null>,
) => {
  const { applications, isLoading, page, setPage, limit } = useApplicationsContext()
  /** Application that opens as soon as another page of the list is loaded. */
  const [opening, setOpening] = useState<IOpening>()

  const content = applications?.content ?? []
  const index = content.findIndex((x) => x.applicationId === selected?.applicationId)
  const isLoaded = applications !== undefined && !isLoading

  const openPage = (nextPage: number, which: IOpening['which'] = 'first') => {
    setOpening({ which, leaving: selected?.applicationId })
    setPage(nextPage)
  }

  const goTo = (step: 1 | -1, from = index) => {
    if (!isLoaded) {
      return
    }

    const neighbour = content[from + step]
    if (neighbour) {
      onSelect(neighbour)
    } else if (step === 1 && !applications.last) {
      openPage(page + 1)
    } else if (step === -1 && page > 0) {
      openPage(page - 1, 'last')
    }
  }

  const openAfterLoading = useEffectEvent(() => {
    if (!opening || !isLoaded) {
      return
    }

    const target = opening.which === 'first' ? content[0] : content[content.length - 1]
    setOpening(undefined)
    // Somebody who has chosen another application since then, or is deciding about this one, wants to stay there
    if (target && selected?.applicationId === opening.leaving && !isDialogOpen()) {
      onSelect(target)
    }
  })

  useEffect(() => {
    openAfterLoading()
  }, [applications, isLoading])

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    const step = STEPS[event.key]
    if (!step || shouldIgnoreArrowKey(event)) {
      return
    }

    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      // Outside of the list, they scroll through the page or the application
      if (!list.current?.contains(event.target as Node)) {
        return
      }
      event.preventDefault()

      // Somebody can have gone on with the Tab key: the neighbours are those of the entry with the focus
      const { application } =
        (event.target as Element).closest<HTMLElement>('[data-application]')?.dataset ?? {}
      const focused = content.findIndex((x) => x.applicationId === application)
      goTo(step, focused >= 0 ? focused : index)
      return
    }

    goTo(step)
  })

  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKeyDown(event)
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [])

  return {
    /** Starts at 1. Missing if the selected application is not in the list. */
    position: isLoaded && index >= 0 ? page * limit + index + 1 : undefined,
    total: applications?.totalElements ?? 0,
    hasPrevious: isLoaded && (index > 0 || page > 0),
    hasNext: isLoaded && (index + 1 < content.length || !applications.last),
    goToPrevious: () => goTo(-1),
    goToNext: () => goTo(1),
    /** Shows another page of the list and opens its first application. */
    openPage: (nextPage: number) => openPage(nextPage),
  }
}
