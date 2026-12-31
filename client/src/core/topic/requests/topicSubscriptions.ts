import type { ApiResponse } from '@/core/requests/request'
import { doRequest } from '@/core/requests/request'

/** The new topics that the user gets emails about. The server leaves out what is empty. */
export interface ITopicSubscriptions {
  researchGroupIds?: string[]
  /** All types without it. */
  thesisType?: string
}

const PATH = '/v2/topic-subscriptions'

export const loadTopicSubscriptions = (
  onLoad: (response: ApiResponse<ITopicSubscriptions>) => unknown,
) => doRequest<ITopicSubscriptions>(PATH, { method: 'GET', requiresAuth: true }, onLoad)

export const replaceTopicSubscriptions = (data: ITopicSubscriptions) =>
  doRequest<ITopicSubscriptions>(PATH, { method: 'PUT', requiresAuth: true, data })

export const changeTopicSubscription = (researchGroupId: string, isSubscribed: boolean) =>
  doRequest<ITopicSubscriptions>(`${PATH}/${researchGroupId}`, {
    method: isSubscribed ? 'PUT' : 'DELETE',
    requiresAuth: true,
  })
