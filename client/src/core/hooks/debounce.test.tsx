import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { useDebounced } from './debounce'

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

test('follows a value once it has stopped changing', () => {
  const { result, rerender } = renderHook(({ text }) => useDebounced(text, 500), {
    initialProps: { text: '' },
  })
  rerender({ text: 'a' })
  act(() => vi.advanceTimersByTime(400))
  rerender({ text: 'ab' })
  act(() => vi.advanceTimersByTime(400))
  expect(result.current).toBe('')
  act(() => vi.advanceTimersByTime(100))
  expect(result.current).toBe('ab')
})
