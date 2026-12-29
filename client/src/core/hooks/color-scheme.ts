import { useCallback, useLayoutEffect, useSyncExternalStore } from 'react'
import { useMediaQuery } from '@/core/hooks/media-query'

export type ColorScheme = 'light' | 'dark'

const STORAGE_KEY = 'color_scheme'
// Written by the UI library that was used before. Users keep what they chose there.
const PREVIOUS_STORAGE_KEY = 'mantine-color-scheme-value'

const listeners = new Set<() => void>()

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  window.addEventListener('storage', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', listener)
  }
}

const getChoice = (): ColorScheme | undefined => {
  const stored = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(PREVIOUS_STORAGE_KEY)
  return stored === 'light' || stored === 'dark' ? stored : undefined
}

const setChoice = (choice: ColorScheme | undefined) => {
  localStorage.removeItem(PREVIOUS_STORAGE_KEY)
  if (choice) {
    localStorage.setItem(STORAGE_KEY, choice)
  } else {
    localStorage.removeItem(STORAGE_KEY)
  }
  listeners.forEach((listener) => listener())
}

/**
 * The colour scheme that the user chose, or the one of the operating system. The AET UI library
 * reads it from the `data-theme` attribute of the page.
 */
export const useColorScheme = () => {
  const system: ColorScheme = useMediaQuery('(prefers-color-scheme: dark)') ? 'dark' : 'light'
  const colorScheme = useSyncExternalStore(subscribe, getChoice) ?? system

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = colorScheme
  }, [colorScheme])

  const toggleColorScheme = useCallback(() => {
    const next = colorScheme === 'dark' ? 'light' : 'dark'
    // Nothing is stored for the colour scheme of the operating system, so it is followed again
    setChoice(next === system ? undefined : next)
  }, [colorScheme, system])

  return { colorScheme, toggleColorScheme }
}
