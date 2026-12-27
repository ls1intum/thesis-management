import { Tag } from '@tumaet/ui-react'
import { CustomAvatar } from '@/core/components/CustomAvatar/CustomAvatar'
import type { ILightUser } from '@/core/user/requests/responses/user'
import classes from './UserInformationRow.module.css'

interface IUserInformationRowProps {
  firstName?: string
  lastName?: string
  username?: string
  email?: string
  /** Why this person cannot be chosen. */
  disableMessage?: string
  /** Shows the picture of this person. */
  user?: ILightUser
  researchGroupAdmin?: boolean
}

/** Name and contact details of a person, in a list. */
const UserInformationRow = (props: IUserInformationRowProps) => {
  const { firstName, lastName, username = 'No username', email = 'No email' } = props
  const { disableMessage, user, researchGroupAdmin = false } = props

  return (
    <div className={classes.row}>
      {user && <CustomAvatar user={user} />}
      <div className={classes.details}>
        <div className={classes.name}>
          <span>{firstName && lastName ? `${firstName} ${lastName}` : 'No name provided'}</span>
          {researchGroupAdmin && <Tag size='sm'>Group admin</Tag>}
          {disableMessage && <span className={classes.message}>{disableMessage}</span>}
        </div>
        <div className={classes.contact}>
          @{username} • {email}
        </div>
      </div>
    </div>
  )
}

export default UserInformationRow
