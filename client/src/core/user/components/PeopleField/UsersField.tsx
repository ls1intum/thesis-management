import { useCallback } from 'react'
import type { IMinimalUser } from '@/core/user/requests/responses/user'
import type { IPeopleFieldProps } from './PeopleField'
import { PeopleField } from './PeopleField'
import { searchUsers } from './search'

const toOption = (user: IMinimalUser) => ({ id: user.userId, user })

interface IUsersFieldProps extends IPeopleFieldProps {
  /** Only people with one of these roles are found. */
  groups: readonly string[]
  /** People who are chosen from the start. */
  knownUsers?: readonly IMinimalUser[]
  /** Ids of the chosen people. */
  value: readonly string[]
  onChange: (value: string[]) => void
}

/** Choice of people with certain roles. */
export const UsersField = ({ groups, knownUsers = [], ...props }: IUsersFieldProps) => {
  const groupList = groups.join(',')
  const search = useCallback(
    async (text: string, controller: AbortController) =>
      (await searchUsers(groupList, text, controller)).map(toOption),
    [groupList],
  )

  return <PeopleField {...props} known={knownUsers.map(toOption)} search={search} />
}
