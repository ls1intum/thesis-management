import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderWithProviders, screen, userEvent } from '@/../test/render'
import type { IApplication } from '@/core/application/requests/responses/application'
import { ReviewComment } from './ReviewComment'

// Regression test for issue #754:
//   Application comments were lost when the reviewer switched to another
//   applicant before the debounced auto-save fired. Leaving an application
//   saves what was typed last.

const doRequest = vi.hoisted(() => vi.fn())
vi.mock('@/core/requests/request', () => ({ doRequest }))

const buildApplication = (applicationId: string, comment?: string) =>
  ({ applicationId, comment }) as IApplication

const element = (application: IApplication) => (
  <ReviewComment
    key={application.applicationId}
    application={application}
    onChange={() => undefined}
  />
)

const comment = () => screen.getByLabelText('Internal comment')

const pause = () => act(() => vi.advanceTimersByTimeAsync(600))

describe('ReviewComment — issue #754 (comment auto-save)', () => {
  let user: ReturnType<typeof userEvent.setup>

  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })
    doRequest.mockReset()
    doRequest.mockImplementation((url: string, options: { data: { comment: string } }) =>
      Promise.resolve({
        ok: true,
        status: 200,
        data: buildApplication(url.split('/')[3], options.data.comment),
      }),
    )
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  const expectSaved = (applicationId: string, text: string) => {
    expect(doRequest).toHaveBeenCalledTimes(1)
    expect(doRequest).toHaveBeenCalledWith(`/v2/applications/${applicationId}/comment`, {
      method: 'PUT',
      requiresAuth: true,
      data: { comment: text },
    })
  }

  it('saves the typed comment when the user switches applicants before the debounce fires', async () => {
    const { rerender } = renderWithProviders(element(buildApplication('app-A')))
    await user.click(comment())
    await user.paste('pending thoughts')
    expect(doRequest).not.toHaveBeenCalled()

    rerender(element(buildApplication('app-B')))

    expectSaved('app-A', 'pending thoughts')
    expect(comment()).toHaveValue('')
  })

  it('saves after a pause, and not again when the user leaves', async () => {
    const { unmount } = renderWithProviders(element(buildApplication('app-A')))
    await user.click(comment())
    await user.paste('leisurely thoughts')
    await pause()
    expectSaved('app-A', 'leisurely thoughts')

    unmount()
    expect(doRequest).toHaveBeenCalledTimes(1)
  })

  it('saves nothing when the comment did not change', async () => {
    const { unmount } = renderWithProviders(element(buildApplication('app-A', 'already saved')))
    expect(comment()).toHaveValue('already saved')
    await user.click(comment())
    await pause()

    unmount()
    expect(doRequest).not.toHaveBeenCalled()
  })

  it('tries again on leaving when saving failed', async () => {
    doRequest.mockResolvedValueOnce({ ok: false, status: 500, data: undefined })
    const { unmount } = renderWithProviders(element(buildApplication('app-A')))
    await user.click(comment())
    await user.paste('thoughts')
    await pause()
    expect(screen.getByText(/The comment is not saved/)).toBeInTheDocument()

    unmount()
    expect(doRequest).toHaveBeenCalledTimes(2)
  })
})
