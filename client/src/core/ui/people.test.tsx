import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const avatarMock = vi.hoisted(() => ({ loadAvatar: vi.fn() }))
vi.mock('@/core/components/CustomAvatar/avatarCache', () => avatarMock)

import { render, screen, waitFor } from '@/../test/render'
import { CustomAvatar } from '@/core/components/CustomAvatar/CustomAvatar'
import type { IAuthenticationContext } from '@/core/providers/AuthenticationContext/context'
import { AuthenticationContext } from '@/core/providers/AuthenticationContext/context'
import type { ILightUser } from '@/core/user/requests/responses/user'
import { Person } from './Person'

const ada = {
  userId: '1',
  firstName: 'Ada',
  lastName: 'Lovelace',
  universityId: 'ge12abc',
  avatar: 'ada.png',
} as ILightUser

const signedIn = ({ children }: { children: ReactNode }) => (
  <AuthenticationContext value={{ isAuthenticated: true } as IAuthenticationContext}>
    {children}
  </AuthenticationContext>
)

describe('people', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    avatarMock.loadAvatar.mockResolvedValue('blob:ada')
  })

  it('shows a name once, with the university ID only when asked for', () => {
    const { rerender } = render(<Person user={ada} />)
    expect(screen.getByText('Ada Lovelace')).toBeVisible()
    // The picture next to the name would be read out as the same name again
    expect(screen.queryByRole('img')).toBeNull()

    rerender(<Person user={ada} withUniversityId />)
    expect(screen.getByText('Ada Lovelace (ge12abc)')).toBeVisible()
  })

  it('names an avatar that stands alone', () => {
    render(<CustomAvatar user={ada} standalone />)
    expect(screen.getByRole('img', { name: 'Ada Lovelace' })).toHaveTextContent('AL')
  })

  it('loads the picture with the session of the user and keeps the initials without one', async () => {
    const { unmount } = render(<CustomAvatar user={ada} />, { wrapper: signedIn })
    await waitFor(() => expect(avatarMock.loadAvatar).toHaveBeenCalledTimes(1))
    unmount()

    avatarMock.loadAvatar.mockClear()
    render(<CustomAvatar user={{ ...ada, avatar: null }} />, { wrapper: signedIn })
    expect(screen.getByText('AL')).toBeInTheDocument()
    expect(avatarMock.loadAvatar).not.toHaveBeenCalled()
  })
})
