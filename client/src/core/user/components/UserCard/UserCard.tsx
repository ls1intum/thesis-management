import { CustomAvatar } from '@/core/components/CustomAvatar/CustomAvatar'
import type { ILightUser } from '@/core/user/requests/responses/user'
import { formatThesisType, formatUser } from '@/core/utils/format'
import classes from './UserCard.module.css'

interface IUserCardProps {
  user: ILightUser
  semester?: number
}

/** Picture, name and studies of a student. */
const UserCard = ({ user, semester }: IUserCardProps) => {
  const program = [user.studyProgram, formatThesisType(user.studyDegree)].filter(Boolean).join(' ')
  const studies = [program, semester && `Semester ${semester}`].filter(Boolean).join(', ')

  return (
    <div className={classes.card}>
      <CustomAvatar user={user} size='large' />
      <div>
        <p className={classes.name}>{formatUser(user)}</p>
        {studies && <p className={classes.studies}>{studies}</p>}
      </div>
    </div>
  )
}

export default UserCard
