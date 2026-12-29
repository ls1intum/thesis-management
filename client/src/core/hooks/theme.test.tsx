import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { useIsSmallerBreakpoint } from '@/core/hooks/theme'

afterEach(() => vi.unstubAllGlobals())

describe('useIsSmallerBreakpoint', () => {
  test('knows the width at once and follows it', () => {
    let width = 40
    const listeners = new Set<() => void>()
    vi.stubGlobal('matchMedia', (query: string) => ({
      get matches() {
        return width <= Number(/max-width: ([\d.]+)em/.exec(query)?.[1])
      },
      addEventListener: (_: string, listener: () => void) => listeners.add(listener),
      removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
    }))

    const seen: boolean[] = []
    const { result } = renderHook(() => {
      const isSmaller = useIsSmallerBreakpoint('sm')
      seen.push(isSmaller)
      return isSmaller
    })
    expect(seen[0]).toBe(true)

    act(() => {
      width = 60
      listeners.forEach((listener) => listener())
    })
    expect(result.current).toBe(false)
  })
})
