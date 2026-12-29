import { Tag } from '@tumaet/ui-react'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import type { IKeycloakStudent, IMinimalUser } from '@/core/user/requests/responses/user'
import type { IPeopleFieldProps, IPersonOption } from './PeopleField'
import { PeopleField } from './PeopleField'
import classes from './PeopleField.module.css'
import { searchUsers } from './search'

const MIN_DIRECTORY_TEXT = 2

// Ids and usernames share one list in the field
const USER = 'user:'
const USERNAME = 'username:'

const withoutPrefix = (values: readonly string[], prefix: string) =>
  values.filter((value) => value.startsWith(prefix)).map((value) => value.slice(prefix.length))

const toUserOption = (user: IMinimalUser): IPersonOption => ({
  id: `${USER}${user.userId}`,
  user,
})

const toDirectoryOption = (student: IKeycloakStudent): IPersonOption => {
  const id = `${USERNAME}${student.username}`
  const hasName = Boolean(student.firstName || student.lastName)
  return {
    id,
    user: {
      userId: id,
      firstName: hasName ? student.firstName : student.email || student.username,
      lastName: hasName ? student.lastName : null,
      avatar: null,
    },
    details: (
      <>
        <span className={classes.email}>{student.email || student.username}</span>
        <Tag size='sm' severity='info'>
          New account
        </Tag>
      </>
    ),
  }
}

const searchStudents = async (text: string, controller: AbortController) => {
  const users = await searchUsers('student', text, controller)
  if (users.length > 0 || text.length < MIN_DIRECTORY_TEXT) {
    return users.map(toUserOption)
  }

  const response = await doRequest<IKeycloakStudent[]>('/v2/users/keycloak/students', {
    method: 'GET',
    requiresAuth: true,
    controller,
    params: { searchKey: text },
  })
  if (!response.ok) {
    throw new Error(getApiResponseErrorMessage(response))
  }
  return response.data.filter((student) => !student.existsLocally).map(toDirectoryOption)
}

export interface IChosenStudents {
  userIds: string[]
  /** Students from the directory of the university, who get an account when the form is saved. */
  usernames: string[]
}

interface IStudentsFieldProps extends IPeopleFieldProps {
  /** Students who are chosen from the start. */
  knownUsers?: readonly IMinimalUser[]
  value: IChosenStudents
  onChange: (value: IChosenStudents) => void
}

/** Choice of students, also of those who have never logged in. */
export const StudentsField = ({
  knownUsers = [],
  value,
  onChange,
  ...props
}: IStudentsFieldProps) => (
  <PeopleField
    {...props}
    known={knownUsers.map(toUserOption)}
    search={searchStudents}
    value={[
      ...value.userIds.map((id) => `${USER}${id}`),
      ...value.usernames.map((username) => `${USERNAME}${username}`),
    ]}
    onChange={(next) =>
      onChange({
        userIds: withoutPrefix(next, USER),
        usernames: withoutPrefix(next, USERNAME),
      })
    }
  />
)
