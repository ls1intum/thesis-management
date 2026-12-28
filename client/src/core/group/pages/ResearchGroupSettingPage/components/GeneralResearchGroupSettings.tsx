import ResearchGroupForm from '@/core/group/components/ResearchGroupForm/ResearchGroupForm'
import type { IResearchGroupPayload } from '@/core/group/components/ResearchGroupForm/useResearchGroupForm'
import type { IResearchGroup } from '@/core/group/requests/responses/researchGroup'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { showSimpleError, showSimpleSuccess } from '@/core/utils/notification'
import { ResearchGroupSettingsCard } from './ResearchGroupSettingsCard'

interface IGeneralResearchGroupSettingsProps {
  group: IResearchGroup
  onSaved: (group: IResearchGroup) => void
}

const GeneralResearchGroupSettings = ({ group, onSaved }: IGeneralResearchGroupSettingsProps) => {
  const save = async (payload: IResearchGroupPayload) => {
    const response = await doRequest<IResearchGroup>(`/v2/research-groups/${group.id}`, {
      method: 'PUT',
      requiresAuth: true,
      data: payload,
    })

    if (response.ok) {
      showSimpleSuccess('Group information saved.')
      onSaved(response.data)
    } else {
      showSimpleError(getApiResponseErrorMessage(response))
    }
    return response.data
  }

  return (
    <ResearchGroupSettingsCard title='Group information'>
      <ResearchGroupForm group={group} onSubmit={save} />
    </ResearchGroupSettingsCard>
  )
}

export default GeneralResearchGroupSettings
