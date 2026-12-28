import type { ReactNode, Ref } from 'react'
import { ApplicationStateTag } from '@/core/application/components/ApplicationStateTag/ApplicationStateTag'
import StudentApplicationCountBadge from '@/core/application/components/StudentApplicationCountBadge/StudentApplicationCountBadge'
import type { IApplication } from '@/core/application/requests/responses/application'
import { CustomAvatar } from '@/core/components/CustomAvatar/CustomAvatar'
import { GLOBAL_CONFIG } from '@/core/config/global'
import { formatUser } from '@/core/utils/format'
import classes from './ApplicantHeader.module.css'

interface IApplicantHeaderProps {
  application: IApplication
  nameRef?: Ref<HTMLHeadingElement>
  /** Shown at the end of the line. */
  actions?: ReactNode
}

/** Who applied, what they study and how far their application is. */
export const ApplicantHeader = ({ application, nameRef, actions }: IApplicantHeaderProps) => {
  const { user } = application

  const studies = [
    GLOBAL_CONFIG.study_degrees[user.studyDegree ?? ''] ?? user.studyDegree,
    user.studyProgram,
  ].filter(Boolean)

  return (
    <div className={classes.header}>
      <CustomAvatar user={user} size='large' />
      <div className={classes.person}>
        <div className={classes.line}>
          <h2 ref={nameRef} tabIndex={-1}>
            {formatUser(user) || 'Unknown person'}
          </h2>
          <ApplicationStateTag state={application.state} />
        </div>
        <div className={classes.line}>
          {studies.length > 0 && <p>{studies.join(', ')}</p>}
          <StudentApplicationCountBadge application={application} />
        </div>
      </div>
      {actions && <div className={classes.actions}>{actions}</div>}
    </div>
  )
}
