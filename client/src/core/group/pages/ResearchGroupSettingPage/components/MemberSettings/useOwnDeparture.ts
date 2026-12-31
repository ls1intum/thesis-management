import { useAuthenticationContext } from '@/core/hooks/authentication'
import { doRequest } from '@/core/requests/request'
import type { IUser } from '@/core/user/requests/responses/user'
import { showSimpleError } from '@/core/utils/notification'

/**
 * Loads the user again if it was they who left the group. The navigation then only offers what they can still open,
 * and the settings of the group say that they have no access anymore.
 */
export const useOwnDeparture = () => {
  const { user, updateUser } = useAuthenticationContext()

  return async (leftId: string) => {
    if (leftId !== user?.userId) {
      return
    }

    const response = await doRequest<IUser>('/v2/user-info', { method: 'GET', requiresAuth: true })
    if (response.ok) {
      updateUser(response.data)
    } else {
      showSimpleError(
        'You left the research group. Reload the page to see what you still have access to.',
      )
    }
  }
}
