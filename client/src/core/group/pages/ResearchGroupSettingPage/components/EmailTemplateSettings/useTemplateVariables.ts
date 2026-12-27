import { useEffect, useState } from 'react'
import { useParams } from 'react-router'
import type { IMailVariableDto } from '@/core/group/requests/responses/emailtemplate'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { showSimpleError } from '@/core/utils/notification'

/** Variables that a template can contain, with examples. `undefined` while they are loading. */
export const useTemplateVariables = (templateId: string | undefined) => {
  const { researchGroupId } = useParams<{ researchGroupId: string }>()
  const [variables, setVariables] = useState<IMailVariableDto[]>()

  useEffect(() => {
    if (!templateId) {
      return
    }

    return doRequest<IMailVariableDto[]>(
      `/v2/email-templates/${templateId}/variables`,
      {
        method: 'GET',
        requiresAuth: true,
        // A default template has no research group: preview it with this group's signature.
        params: researchGroupId ? { researchGroupId } : undefined,
      },
      (res) => {
        if (res.ok) {
          setVariables(res.data ?? [])
        } else {
          setVariables([])
          showSimpleError(getApiResponseErrorMessage(res))
        }
      },
    )
  }, [templateId, researchGroupId])

  return variables
}
