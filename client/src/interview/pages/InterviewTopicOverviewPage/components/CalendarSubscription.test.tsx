import { beforeEach, describe, expect, test, vi } from 'vitest'
import { render, screen, userEvent } from '@/../test/render'
import { CalendarSubscription } from './CalendarSubscription'

const doRequest = vi.hoisted(() => vi.fn())
const showSimpleError = vi.hoisted(() => vi.fn())
const showSimpleSuccess = vi.hoisted(() => vi.fn())

vi.mock('@/core/requests/request', () => ({ doRequest }))
vi.mock('@/core/utils/notification', () => ({ showSimpleError, showSimpleSuccess }))

const open = async () => {
  render(<CalendarSubscription />)
  expect(doRequest).not.toHaveBeenCalled()
  await userEvent.click(screen.getByRole('button', { name: 'Subscribe to calendar' }))
}

describe('CalendarSubscription', () => {
  beforeEach(() => vi.clearAllMocks())

  test('loads the secret address when it is opened and can replace it', async () => {
    doRequest.mockResolvedValueOnce({ ok: true, status: 200, data: { token: 'first' } })
    await open()
    expect(await screen.findByText(/\/calendar\/interviews\/personal\/first$/)).toBeVisible()

    doRequest.mockResolvedValueOnce({ ok: true, status: 200, data: { token: 'second' } })
    await userEvent.click(screen.getByRole('button', { name: 'Create new address' }))

    expect(await screen.findByText(/\/personal\/second$/)).toBeVisible()
    expect(doRequest).toHaveBeenLastCalledWith(
      '/v2/calendar/interviews/address/replace',
      expect.objectContaining({ method: 'POST', requiresAuth: true }),
    )
    expect(showSimpleSuccess).toHaveBeenCalled()
  })

  test('keeps the address if it could not be replaced', async () => {
    doRequest.mockResolvedValueOnce({ ok: true, status: 200, data: { token: 'first' } })
    await open()
    await screen.findByText(/\/personal\/first$/)

    doRequest.mockResolvedValueOnce({ ok: false, status: 500, data: undefined })
    await userEvent.click(screen.getByRole('button', { name: 'Create new address' }))

    await vi.waitFor(() => expect(showSimpleError).toHaveBeenCalled())
    expect(screen.getByText(/\/personal\/first$/)).toBeVisible()
  })

  test('says that the address could not be loaded and tries again', async () => {
    doRequest.mockResolvedValueOnce({ ok: false, status: 500, data: undefined })
    await open()
    expect(await screen.findByText('The calendar address could not be loaded')).toBeVisible()

    doRequest.mockResolvedValueOnce({ ok: true, status: 200, data: { token: 'first' } })
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText(/\/personal\/first$/)).toBeVisible()
  })
})
