import { describe, expect, test, vi } from 'vitest'
import { render, screen, userEvent } from '@/../test/render'
import { PlannedPresentations } from './PlannedPresentations'

const doRequest = vi.hoisted(() => vi.fn())

vi.mock('@/core/requests/request', () => ({ doRequest }))
vi.mock('@/core/utils/notification', () => ({ showSimpleError: vi.fn() }))

describe('PlannedPresentations', () => {
  test('says that the presentations could not be loaded and loads them again', async () => {
    let isServerDown = true
    doRequest.mockImplementation(
      (_url: string, _options: object, done: (response: object) => void) => {
        done(isServerDown ? { ok: false, status: 500 } : { ok: true, data: {} })
        return () => undefined
      },
    )
    render(<PlannedPresentations />)
    expect(screen.getByText('The presentations could not be loaded')).toBeVisible()
    expect(screen.queryByText('Loading presentations')).not.toBeInTheDocument()

    isServerDown = false
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(screen.getByText('No presentations planned')).toBeVisible()
  })
})
