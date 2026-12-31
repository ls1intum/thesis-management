import { useEffect, useState } from 'react'
import { PlusIcon } from '@phosphor-icons/react'
import { Button, EmptyState, SearchField, Tag } from '@tumaet/ui-react'
import { CustomAvatar } from '@/core/components/CustomAvatar/CustomAvatar'
import groupClasses from '@/core/group/group.module.css'
import type { IResearchGroup } from '@/core/group/requests/responses/researchGroup'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import type { PaginationResponse } from '@/core/requests/responses/pagination'
import { ListTable } from '@/core/ui/ListTable'
import { Loading } from '@/core/ui/Loading'
import { LoadingFailed } from '@/core/ui/LoadingFailed'
import { Section } from '@/core/ui/Section'
import { Stack } from '@/core/ui/Stack'
import type { IDirectoryPerson } from '@/core/user/components/KeycloakUserAutocomplete.tsx/KeycloakUserAutocomplete'
import type { ILightUser } from '@/core/user/requests/responses/user'
import { showSimpleError, showSimpleSuccess } from '@/core/utils/notification'
import AddResearchGroupMemberModal from './AddResearchGroupMemberModal'
import type { IWorkSuccessors } from './LeaveGroupModal'
import { MemberActions } from './MemberActions'
import type { MemberRole } from './MemberRoleSelect'
import { MemberRoleSelect } from './MemberRoleSelect'
import { MAX_MEMBERS, nameOf, roleOf, successorsOf } from './members'
import classes from './ResearchGroupMembers.module.css'
import { useOwnDeparture } from './useOwnDeparture'

const isGroupAdmin = ({ groups = [] }: ILightUser) => groups.includes('group-admin')

const matches = (member: ILightUser, search: string) => {
  const { firstName = '', lastName = '', universityId = '', email = '' } = member
  return `${firstName}${lastName}${universityId}${email}${lastName}${firstName}`
    .toLowerCase()
    .replaceAll(' ', '')
    .includes(search.toLowerCase().replaceAll(' ', ''))
}

const ResearchGroupMembers = ({ group }: { group: IResearchGroup }) => {
  const [members, setMembers] = useState<ILightUser[]>()
  const [failed, setFailed] = useState(false)
  const [attempts, setAttempts] = useState(0)
  const [search, setSearch] = useState('')
  const [isAdding, setIsAdding] = useState(false)
  const reportDeparture = useOwnDeparture()

  const path = `/v2/research-groups/${group.id}`
  const headId = group.head?.userId

  // The search only covers what is loaded, so all members are loaded at once. Another head also changes who is in the group
  useEffect(() => {
    setMembers(undefined)
    setFailed(false)

    return doRequest<PaginationResponse<ILightUser>>(
      `/v2/research-groups/${group.id}/members`,
      { method: 'GET', requiresAuth: true, params: { limit: MAX_MEMBERS } },
      (res) => {
        if (res.ok) {
          setMembers(res.data.content ?? [])
        } else {
          setFailed(true)
          showSimpleError(getApiResponseErrorMessage(res))
        }
      },
    )
  }, [group.id, headId, attempts])

  /** The person after the change, or `undefined` if it failed. */
  const change = async (
    url: string,
    options?: { params?: Record<string, string>; data?: object },
  ) => {
    const response = await doRequest<ILightUser>(url, {
      method: 'PUT',
      requiresAuth: true,
      ...options,
    })

    if (response.ok) {
      return response.data
    }

    showSimpleError(getApiResponseErrorMessage(response))
    return undefined
  }

  const updateGroups = (userId: string, groups: ILightUser['groups']) =>
    setMembers((current) =>
      current?.map((member) => (member.userId === userId ? { ...member, groups } : member)),
    )

  const add = async ({ username, name }: IDirectoryPerson) => {
    const added = await change(`${path}/assign/${username}`)

    if (added) {
      setIsAdding(false)
      // A list that could not be loaded must not look as if this was the only member
      setMembers((current) => current && [...current, added])
      showSimpleSuccess(`${name} is now a member of the group.`)
    }
  }

  const remove = async (member: ILightUser, successors: IWorkSuccessors) => {
    const removed = await change(`${path}/remove/${member.userId}`, { data: successors })

    if (removed) {
      setMembers((current) => current?.filter(({ userId }) => userId !== member.userId))
      showSimpleSuccess(`${nameOf(member)} is no longer a member of the group.`)
      await reportDeparture(member.userId)
    }
    return Boolean(removed)
  }

  const changeRole = async (member: ILightUser, role: MemberRole) => {
    const changed = await change(`${path}/member/${member.userId}/role`, { params: { role } })

    if (changed) {
      updateGroups(member.userId, changed.groups)
      showSimpleSuccess(
        `${nameOf(member)} is now ${role === 'supervisor' ? 'an examiner' : 'a supervisor'}.`,
      )
    }
  }

  const toggleGroupAdmin = async (member: ILightUser) => {
    const changed = await change(`${path}/member/${member.userId}/group-admin`)

    if (changed) {
      updateGroups(member.userId, changed.groups)
      showSimpleSuccess(
        `${nameOf(member)} is ${isGroupAdmin(changed) ? 'now' : 'no longer'} a group admin.`,
      )
    }
  }

  const list = () => {
    if (failed) {
      return (
        <LoadingFailed
          title='The members could not be loaded'
          headingLevel={3}
          onRetry={() => setAttempts((count) => count + 1)}
        />
      )
    }

    if (!members) {
      return <Loading>Loading members</Loading>
    }

    const shown = members
      .filter((member) => matches(member, search))
      .toSorted((a, b) => Number(b.userId === headId) - Number(a.userId === headId))

    if (shown.length === 0) {
      return (
        <EmptyState
          variant='plain'
          title={search ? 'No members found' : 'No members yet'}
          description={
            search ? 'Try another name, username or email address.' : 'Add the first one to start.'
          }
        />
      )
    }

    return (
      <ListTable
        label='Members'
        rows={shown}
        rowKey={({ userId }) => userId}
        columns={[
          {
            key: 'member',
            title: 'Member',
            render: (member) => <Member member={member} isHead={member.userId === headId} />,
          },
          {
            key: 'role',
            title: 'Role',
            render: (member) => (
              <MemberRoleSelect
                name={nameOf(member)}
                value={roleOf(member)}
                onChange={(role) => void changeRole(member, role)}
              />
            ),
          },
          {
            key: 'actions',
            title: 'Actions',
            render: (member) =>
              member.userId !== headId && (
                <MemberActions
                  name={nameOf(member)}
                  openWorkPath={`${path}/members/${member.userId}/open-work`}
                  successors={successorsOf(members, member.userId)}
                  isGroupAdmin={isGroupAdmin(member)}
                  onToggleGroupAdmin={() => void toggleGroupAdmin(member)}
                  onRemove={(successors) => remove(member, successors)}
                />
              ),
          },
        ]}
      />
    )
  }

  return (
    <Section
      title='Members'
      flush
      actions={
        <Button size='small' icon={<PlusIcon />} onClick={() => setIsAdding(true)}>
          Add member
        </Button>
      }
    >
      <div className={classes.text}>
        <Stack>
          <p className={groupClasses.hint}>
            Examiners and supervisors can work with the theses, topics and applications of the
            group. Group admins can also change these settings and the members.
          </p>
          <SearchField placeholder='Search members' value={search} onValueChange={setSearch} />
        </Stack>
      </div>
      {list()}
      <AddResearchGroupMemberModal
        opened={isAdding}
        onClose={() => setIsAdding(false)}
        groupName={group.name}
        onAdd={add}
      />
    </Section>
  )
}

const Member = ({ member, isHead }: { member: ILightUser; isHead: boolean }) => (
  <div className={classes.member}>
    <CustomAvatar user={member} />
    <div>
      <div className={classes.name}>
        {nameOf(member)}
        {isHead && <Tag size='sm'>Head</Tag>}
        {isGroupAdmin(member) && (
          <Tag size='sm' severity='info'>
            Group admin
          </Tag>
        )}
      </div>
      <p>{[member.universityId, member.email].filter(Boolean).join(' · ')}</p>
      {isHead && (
        <p>
          The head cannot be removed, and their admin role cannot be changed. Choose another head in
          the group information first.
        </p>
      )}
    </div>
  </div>
)

export default ResearchGroupMembers
