import { useEffect } from 'react'
import { GLOBAL_CONFIG } from '@/core/config/global'
import { useMediaQuery } from '@/core/hooks/media-query'

const BREAKPOINTS = { sm: '48em', md: '62em', lg: '75em', xl: '88em', '3xl': '120em' }

export function useIsSmallerBreakpoint(breakpoint: keyof typeof BREAKPOINTS) {
  return useMediaQuery(`(max-width: ${BREAKPOINTS[breakpoint]})`)
}

export function usePageTitle(title: string) {
  useEffect(() => {
    const previousTitle = document.title

    document.title = `${title} - ${GLOBAL_CONFIG.title}`

    return () => {
      document.title = previousTitle
    }
  }, [title])
}
