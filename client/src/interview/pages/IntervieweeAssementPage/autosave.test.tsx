import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@/../test/render'
import { useAutosave } from './autosave'

interface IAssessment {
  score: number
  note: string
}

const save = vi.fn<(changes: Partial<IAssessment>) => Promise<boolean>>()

const wait = (milliseconds: number) => act(() => vi.advanceTimersByTimeAsync(milliseconds))

describe('useAutosave', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    save.mockReset().mockResolvedValue(true)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  const start = () => renderHook(() => useAutosave<IAssessment>(save))

  it('saves nothing before something changes, and typed text once after a pause', async () => {
    const { result } = start()
    await wait(5000)
    expect(save).not.toHaveBeenCalled()

    act(() => result.current.change({ note: 'G' }, 1000))
    await wait(500)
    act(() => result.current.change({ note: 'Good' }, 1000))
    await wait(999)
    expect(save).not.toHaveBeenCalled()

    await wait(1)
    expect(save.mock.calls).toEqual([[{ note: 'Good' }]])
    expect(result.current.state).toBe('saved')
  })

  it('sends changes made during a request afterwards', async () => {
    let finish: (ok: boolean) => void = () => undefined
    save.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)))
    const { result } = start()
    act(() => result.current.change({ score: 4 }, 0))
    await wait(0)
    act(() => result.current.change({ note: 'Good' }, 0))
    await wait(100)
    expect(save).toHaveBeenCalledTimes(1)

    finish(true)
    await wait(0)
    expect(save.mock.calls).toEqual([[{ score: 4 }], [{ note: 'Good' }]])
  })

  it('keeps what could not be saved for the next attempt', async () => {
    save.mockResolvedValueOnce(false)
    const { result } = start()
    act(() => result.current.change({ note: 'Good' }, 0))
    await wait(0)
    expect(result.current.state).toBe('failed')

    act(() => result.current.change({ score: 4 }, 0))
    await wait(0)
    expect(save).toHaveBeenLastCalledWith({ note: 'Good', score: 4 })
    expect(result.current.state).toBe('saved')
  })

  it('saves at once when the page is left', () => {
    const { result, unmount } = start()
    act(() => result.current.change({ note: 'Good' }, 1000))
    unmount()
    expect(save).toHaveBeenCalledWith({ note: 'Good' })
  })
})
