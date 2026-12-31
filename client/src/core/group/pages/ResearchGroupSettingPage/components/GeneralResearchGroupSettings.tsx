import { useEffect, useRef, useState } from 'react'
import ResearchGroupForm from '@/core/group/components/ResearchGroupForm/ResearchGroupForm'
import type { IResearchGroupPayload } from '@/core/group/components/ResearchGroupForm/useResearchGroupForm'
import type { IResearchGroup } from '@/core/group/requests/responses/researchGroup'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import type { PaginationResponse } from '@/core/requests/responses/pagination'
import type { ILightUser } from '@/core/user/requests/responses/user'
import { formatUser } from '@/core/utils/format'
import { showSimpleError, showSimpleSuccess } from '@/core/utils/notification'
import type { IWorkSuccessors } from './MemberSettings/LeaveGroupModal'
import { LeaveGroupModal } from './MemberSettings/LeaveGroupModal'
import type { ISuccessor } from './MemberSettings/members'
import { MAX_MEMBERS, successorsOf } from './MemberSettings/members'
import { useOwnDeparture } from './MemberSettings/useOwnDeparture'
import { ResearchGroupSettingsCard } from './ResearchGroupSettingsCard'

interface IGeneralResearchGroupSettingsProps {
  group: IResearchGroup
  onSaved: (group: IResearchGroup) => void
}

/** Changes that wait for the answer to who takes over from the previous head. */
interface IHeadChange {
  payload: IResearchGroupPayload
  headName: string
  /** The group gets the new head while the dialog is still open. */
  oldHeadId: string
  oldHeadName: string
  successors: ISuccessor[]
}

const GeneralResearchGroupSettings = ({ group, onSaved }: IGeneralResearchGroupSettingsProps) => {
  const [headChange, setHeadChange] = useState<IHeadChange>()
  // Tells the form how it ended. It counts as being saved until then.
  const finish = useRef<(saved?: IResearchGroup) => void>(undefined)

  const reportDeparture = useOwnDeparture()

  const isShown = useRef(false)

  useEffect(() => {
    isShown.current = true
    return () => {
      isShown.current = false
      finish.current?.()
    }
  }, [])

  const path = `/v2/research-groups/${group.id}`
  const headId = group.head?.userId

  const store = async (data: IResearchGroupPayload & { successors?: IWorkSuccessors }) => {
    const response = await doRequest<IResearchGroup>(path, {
      method: 'PUT',
      requiresAuth: true,
      data,
    })

    if (response.ok) {
      showSimpleSuccess('Group information saved.')
      // First, because the previous head cannot load the members of the group anymore
      if (headId && response.data.head?.userId !== headId) {
        await reportDeparture(headId)
      }
      onSaved(response.data)
      return response.data
    }
    showSimpleError(getApiResponseErrorMessage(response))
    return undefined
  }

  const save = async (payload: IResearchGroupPayload, headName: string) => {
    if (!payload.headUsername || !headId) {
      return store(payload)
    }

    const response = await doRequest<PaginationResponse<ILightUser>>(`${path}/members`, {
      method: 'GET',
      requiresAuth: true,
      params: { limit: MAX_MEMBERS },
    })
    // Nobody could answer the question anymore
    if (!isShown.current) {
      return undefined
    }
    // Only the members tell whether the chosen person already is the head
    if (!response.ok) {
      showSimpleError(getApiResponseErrorMessage(response))
      return undefined
    }
    const members = response.data.content ?? []
    const oldHead = members.find(({ userId }) => userId === headId)
    // Somebody chose the current head again
    if (oldHead?.universityId === payload.headUsername) {
      return store(payload)
    }

    setHeadChange({
      payload,
      headName,
      oldHeadId: headId,
      oldHeadName: formatUser(group.head) || 'The previous head',
      successors: [
        { username: payload.headUsername, name: headName, isExaminer: true },
        // The new head may already be a member
        ...successorsOf(members, headId).filter(
          ({ username }) => username !== payload.headUsername,
        ),
      ],
    })
    return new Promise<IResearchGroup | undefined>((resolve) => {
      finish.current = resolve
    })
  }

  const changeHead = async (successors: IWorkSuccessors) => {
    const saved = headChange && (await store({ ...headChange.payload, successors }))
    if (saved) {
      finish.current?.(saved)
    }
    return Boolean(saved)
  }

  return (
    <ResearchGroupSettingsCard title='Group information'>
      <ResearchGroupForm group={group} onSubmit={save} />
      <LeaveGroupModal
        title='Change head'
        question={`${headChange?.headName} becomes the head. ${headChange?.oldHeadName} leaves the research group and loses all roles in it.`}
        name={headChange?.oldHeadName ?? ''}
        openWorkPath={`${path}/members/${headChange?.oldHeadId}/open-work`}
        successors={headChange?.successors ?? []}
        opened={headChange !== undefined}
        onClose={() => {
          setHeadChange(undefined)
          finish.current?.()
        }}
        onConfirm={changeHead}
      />
    </ResearchGroupSettingsCard>
  )
}

export default GeneralResearchGroupSettings
