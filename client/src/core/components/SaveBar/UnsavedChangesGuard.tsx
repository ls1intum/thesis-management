import { useEffect } from 'react'
import { useBlocker } from 'react-router'
import { hasUnsavedChanges, reportAttemptToLeave, useSaveBarState } from '@/core/hooks/save-bar'

const askBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault()

/**
 * Keeps the user on a page with unsaved changes. The router supports a single blocker, so there is one
 * for the whole application.
 */
const UnsavedChangesGuard = () => {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      hasUnsavedChanges() &&
      // Tabs can be a part of the query
      `${currentLocation.pathname}${currentLocation.search}` !==
        `${nextLocation.pathname}${nextLocation.search}`,
  )

  useEffect(() => {
    if (blocker.state === 'blocked') {
      blocker.reset()
      reportAttemptToLeave()
    }
  }, [blocker])

  // The browser asks when the window is closed or loads another website
  const isChanged = useSaveBarState().forms.size > 0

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
