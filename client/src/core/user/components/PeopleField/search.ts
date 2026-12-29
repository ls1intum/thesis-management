import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import type { PaginationResponse } from '@/core/requests/responses/pagination'
import type { ILightUser } from '@/core/user/requests/responses/user'

const MAX_RESULTS = 20

/** People who have logged in before. `groups` is a list of roles separated by commas. */
export const searchUsers = async (groups: string, text: string, controller: AbortController) => {
  const response = await doRequest<PaginationResponse<ILightUser>>('/v2/users', {
    method: 'GET',
    requiresAuth: true,
    controller,
    params: { groups, searchQuery: text, page: '0', limit: String(MAX_RESULTS) },
  })
  if (!response.ok) {
    throw new Error(getApiResponseErrorMessage(response))
  }
  return response.data.content ?? []
}
