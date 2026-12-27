import { useCallback } from 'react'
import { useParams } from 'react-router'
import type { IResearchGroupSettings } from '@/core/group/requests/responses/researchGroupSettings'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { showSimpleError } from '@/core/utils/notification'

/** What every settings card gets: the stored settings, and a way to tell the page what was saved. */
export interface ISettingsCardProps {
  settings: IResearchGroupSettings
  onSaved: (changes: Partial<IResearchGroupSettings>) => void
}

/**
 * Saves a part of the settings of the group in the address. The other parts stay as they are.
 * The result is `undefined` if that failed; the user has been told by then.
 */
export const useSaveSettings = () => {
  const { researchGroupId } = useParams<{ researchGroupId: string }>()

  return useCallback(
    async (
      changes: Partial<IResearchGroupSettings>,
    ): Promise<IResearchGroupSettings | undefined> => {
      const response = await doRequest<IResearchGroupSettings>(
        `/v2/research-group-settings/${researchGroupId}`,
        { method: 'POST', requiresAuth: true, data: changes },
      )

      if (response.ok) {
        return response.data
      }

      showSimpleError(getApiResponseErrorMessage(response))
      return undefined
    },
    [researchGroupId],
  )
}
