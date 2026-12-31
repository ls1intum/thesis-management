import type { ILightUser } from '@/core/user/requests/responses/user'
import { formatUser } from '@/core/utils/format'
import type { MemberRole } from './MemberRoleSelect'

/** The most members the server returns at once. */
export const MAX_MEMBERS = 500

export const nameOf = (member: ILightUser) => formatUser(member) || 'Unknown person'

export const roleOf = ({ groups = [] }: ILightUser): MemberRole | null => {
  if (groups.includes('supervisor')) {
    return 'supervisor'
  }
  return groups.includes('advisor') ? 'advisor' : null
}

/** Somebody who can take over the open work of a person who leaves the group. */
export interface ISuccessor {
  username: string
  name: string
  /** Examiners can also supervise, but not the other way round. */
  isExaminer: boolean
}

/** Everybody who can take over from the given member. */
export const successorsOf = (members: ILightUser[], leavingId: string | undefined): ISuccessor[] =>
  members
    .filter((member) => member.userId !== leavingId && member.universityId && roleOf(member))
    .map((member) => ({
      username: member.universityId ?? '',
      name: nameOf(member),
      isExaminer: roleOf(member) === 'supervisor',
    }))
