import { useCallback, useSyncExternalStore } from 'react'

/** Whether a media query matches. The answer is there with the first rendering. */
export const useMediaQuery = (query: string) =>
  useSyncExternalStore(
    useCallback(
      (onChange) => {
        const list = window.matchMedia(query)
        list.addEventListener('change', onChange)
        return () => list.removeEventListener('change', onChange)
      },
      [query],
    ),
    () => window.matchMedia(query).matches,
  )
