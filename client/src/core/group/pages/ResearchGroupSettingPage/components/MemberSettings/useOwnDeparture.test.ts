import { renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { useOwnDeparture } from './useOwnDeparture'

const mocks = vi.hoisted(() => ({
  doRequest: vi.fn(),
  updateUser: vi.fn(),
  showSimpleError: vi.fn(),
}))

vi.mock('@/core/requests/request', () => ({ doRequest: mocks.doRequest }))
vi.mock('@/core/utils/notification', () => ({ showSimpleError: mocks.showSimpleError }))
vi.mock('@/core/hooks/authentication', () => ({
  useAuthenticationContext: () => ({ user: { userId: 'me' }, updateUser: mocks.updateUser }),
}))

const leave = (userId: string) => renderHook(useOwnDeparture).result.current(userId)

describe('useOwnDeparture', () => {
  beforeEach(() => Object.values(mocks).forEach((mock) => mock.mockReset()))

  test('loads the user again who left', async () => {
    mocks.doRequest.mockResolvedValue({ ok: true, data: { userId: 'me', groups: ['student'] } })
    await leave('me')

    expect(mocks.updateUser).toHaveBeenCalledExactlyOnceWith({ userId: 'me', groups: ['student'] })
  })

  test('asks to reload the page when that failed', async () => {
    mocks.doRequest.mockResolvedValue({ ok: false, status: 500 })
    await leave('me')

    expect(mocks.updateUser).not.toHaveBeenCalled()
    expect(mocks.showSimpleError).toHaveBeenCalledExactlyOnceWith(
      expect.stringContaining('Reload the page'),
    )
  })

  test('does nothing when somebody else left', async () => {
    await leave('somebody')

    expect(mocks.doRequest).not.toHaveBeenCalled()
  })
})
