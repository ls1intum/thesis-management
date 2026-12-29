import type { IMinimalUser } from '@/core/user/requests/responses/user'
import { Person } from './Person'
import classes from './ui.module.css'

interface IPersonListProps {
  users: IMinimalUser[]
  withUniversityId?: boolean
  muted?: boolean
}

/** Picture and name of every person. */
export const PersonList = ({ users, ...personProps }: IPersonListProps) => {
  if (users.length === 0) {
    return null
  }

  return (
    <ul className={classes.personList}>
      {users.map((user) => (
        <li key={user.userId}>
          <Person user={user} {...personProps} />
        </li>
      ))}
    </ul>
  )
}
