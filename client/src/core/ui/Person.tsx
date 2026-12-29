import { CustomAvatar } from '@/core/components/CustomAvatar/CustomAvatar'
import type { IMinimalUser } from '@/core/user/requests/responses/user'
import { formatUser } from '@/core/utils/format'
import classes from './ui.module.css'

interface IPersonProps {
  user: IMinimalUser
  withUniversityId?: boolean
  /** For people who are not the subject, or cannot be chosen. */
  muted?: boolean
}

/** Picture and name of one person. */
export const Person = ({ user, withUniversityId = false, muted = false }: IPersonProps) => (
  <span className={classes.person} data-muted={muted || undefined}>
    <CustomAvatar user={user} size='small' />
    <span>{formatUser(user, { withUniversityId }) || 'Unknown person'}</span>
  </span>
)
