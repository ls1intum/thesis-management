import { CustomAvatar } from '@/core/components/CustomAvatar/CustomAvatar'
import type { IMinimalUser } from '@/core/user/requests/responses/user'
import { formatUser } from '@/core/utils/format'
import classes from './ui.module.css'

interface IPersonListProps {
  users: IMinimalUser[]
}

/** Picture and name of every person. */
export const PersonList = ({ users }: IPersonListProps) => {
  if (users.length === 0) {
    return null
  }

  return (
    <ul className={classes.personList}>
      {users.map((user) => (
        <li key={user.userId}>
          <span aria-hidden='true'>
            <CustomAvatar user={user} size={24} />
          </span>
          <span>{formatUser(user) || 'Unknown person'}</span>
        </li>
      ))}
    </ul>
  )
}
