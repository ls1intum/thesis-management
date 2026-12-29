import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { render, screen, userEvent } from '@/../test/render'
import { ColorSchemeToggleButton } from '@/core/components/ColorSchemeToggleButton/ColorSchemeToggleButton'
import { useColorScheme } from '@/core/hooks/color-scheme'

/** Pretends that the operating system is set to dark or light and can be switched. */
const stubSystem = (initial: 'light' | 'dark') => {
  let scheme = initial
  const listeners = new Set<() => void>()
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      return query.includes('prefers-color-scheme: dark') && scheme === 'dark'
    },
    media: query,
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  }))
  return (next: 'light' | 'dark') => {
    scheme = next
    listeners.forEach((listener) => listener())
  }
}

const scheme = () => renderHook(() => useColorScheme()).result

beforeEach(() => localStorage.clear())

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
  delete document.documentElement.dataset.theme
})

describe('useColorScheme', () => {
  test.each(['light', 'dark'] as const)('follows the operating system: %s', (system) => {
    stubSystem(system)
    expect(scheme().current.colorScheme).toBe(system)
    expect(document.documentElement).toHaveAttribute('data-theme', system)
  })

  test('follows a change of the operating system', () => {
    const setSystem = stubSystem('light')
    const result = scheme()
    act(() => setSystem('dark'))
    expect(result.current.colorScheme).toBe('dark')
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
  })

  test('keeps the choice of the user for the next visit', () => {
    const setSystem = stubSystem('light')
    const firstVisit = scheme()
    act(() => firstVisit.current.toggleColorScheme())

    const nextVisit = scheme()
    expect(nextVisit.current.colorScheme).toBe('dark')
    act(() => setSystem('dark'))
    act(() => setSystem('light'))
    expect(nextVisit.current.colorScheme).toBe('dark')
  })

  test('follows the operating system again when the user goes back to its colour scheme', () => {
    const setSystem = stubSystem('light')
    const result = scheme()
    act(() => result.current.toggleColorScheme())
    act(() => result.current.toggleColorScheme())
    expect(result.current.colorScheme).toBe('light')

    act(() => setSystem('dark'))
    expect(result.current.colorScheme).toBe('dark')
  })

  test('takes over the choice from before the AET UI library', () => {
    stubSystem('light')
    localStorage.setItem('mantine-color-scheme-value', 'dark')
    const result = scheme()
    expect(result.current.colorScheme).toBe('dark')

    act(() => result.current.toggleColorScheme())
    expect(scheme().current.colorScheme).toBe('light')
  })

  test('ignores a stored value that is no colour scheme', () => {
    stubSystem('dark')
    localStorage.setItem('color_scheme', 'purple')
    expect(scheme().current.colorScheme).toBe('dark')
  })

  test('follows a change in another tab', () => {
    stubSystem('light')
    const result = scheme()
    localStorage.setItem('color_scheme', 'dark')
    act(() => void window.dispatchEvent(new StorageEvent('storage', { key: 'color_scheme' })))
    expect(result.current.colorScheme).toBe('dark')
  })
})

describe('ColorSchemeToggleButton', () => {
  test('says what it does and switches', async () => {
    stubSystem('light')
    render(<ColorSchemeToggleButton />)
    await userEvent.click(screen.getByRole('button', { name: 'Switch to dark mode' }))
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
    expect(screen.getByRole('button', { name: 'Switch to light mode' })).toBeInTheDocument()
  })
})
