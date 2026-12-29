import { useEffect } from 'react'
import type { Location } from 'react-router'
import { useBlocker } from 'react-router'
import {
  hasUnsavedChanges,
  reportAttemptToLeave,
  useHasUnsavedChanges,
} from '@/core/hooks/save-bar'

const askBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault()

/** Tabs can be a part of the query. What somebody looks for in a list does not lead away from the page. */
const placeOf = ({ pathname, search }: Location) => {
  const query = new URLSearchParams(search)
  query.delete('search')
  return `${pathname}?${query}`
}

/**
 * Keeps the user on a page with unsaved changes. The router supports a single blocker, so there is one
 * for the whole application.
 */
const UnsavedChangesGuard = () => {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      hasUnsavedChanges() && placeOf(currentLocation) !== placeOf(nextLocation),
  )

  useEffect(() => {
    if (blocker.state === 'blocked') {
      blocker.reset()
      reportAttemptToLeave()
    }
  }, [blocker])

  // The browser asks when the window is closed or loads another website
  const isChanged = useHasUnsavedChanges()

  useEffect(() => {
    if (!isChanged) {
      return undefined
    }
    window.addEventListener('beforeunload', askBeforeUnload)
    return () => window.removeEventListener('beforeunload', askBeforeUnload)
  }, [isChanged])

  return null
}

export default UnsavedChangesGuard
