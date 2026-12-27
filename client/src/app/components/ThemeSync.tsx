import { useLayoutEffect } from 'react'
import { useComputedColorScheme } from '@mantine/core'

/**
 * Passes the colour scheme that Mantine resolved from the setting or the operating system on to
 * the AET UI library, which reads it from `data-theme`. Both libraries change together this way.
 */
export const ThemeSync = () => {
  const scheme = useComputedColorScheme('light', { getInitialValueInEffect: false })

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = scheme
  }, [scheme])

  return null
}
