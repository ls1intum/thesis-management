import {
  type IApplicationLimit,
  isApplicationLimitReached,
} from '@/core/application/requests/responses/applicationLimit'
import { pluralize } from '@/core/utils/format'
import classes from './ApplicationLimitInfo.module.css'

interface IApplicationLimitInfoProps {
  limit: IApplicationLimit | undefined
  /** False if the limit does not apply, e.g. when editing an application that already counts. */
  showLimitReached?: boolean
}

/** Tells students how many open applications a research group accepts per student, and how many they have. */
const ApplicationLimitInfo = ({ limit, showLimitReached = true }: IApplicationLimitInfoProps) => {
  const maxOpenApplications = limit?.maxOpenApplications

  if (maxOpenApplications === undefined) {
    return null
  }

  const openApplicationsLabel = `open ${pluralize('application', maxOpenApplications)}`

  return (
    <div className={classes.info}>
      <p>
        This research group accepts up to {maxOpenApplications} {openApplicationsLabel} per student.
      </p>
      {limit?.openApplications !== undefined && (
        <p>
          You have {limit.openApplications} of {maxOpenApplications} {openApplicationsLabel} in this
          research group.
        </p>
      )}
      {showLimitReached && isApplicationLimitReached(limit) && (
        <p className={classes.reached}>
          You can apply again once one of your open applications in this research group has been
          accepted or rejected.
        </p>
      )}
    </div>
  )
}

export default ApplicationLimitInfo
