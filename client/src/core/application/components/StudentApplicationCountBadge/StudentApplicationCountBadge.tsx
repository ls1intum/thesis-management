import {
  Tooltip,
  TooltipPopup,
  TooltipPortal,
  TooltipPositioner,
  TooltipTrigger,
} from '@tumaet/ui-react'
import { Link } from 'react-router'
import {
  STUDENT_APPLICATION_COUNT_STATES,
  getTotalApplicationCount,
} from '@/core/application/components/StudentApplicationCountBadge/studentApplicationCounts'
import type { IApplication } from '@/core/application/requests/responses/application'
import { useIsSmallerBreakpoint } from '@/core/hooks/theme'
import { formatApplicationState, pluralize } from '@/core/utils/format'
import classes from './StudentApplicationCountBadge.module.css'

interface IStudentApplicationCountBadgeProps {
  application: IApplication
}

/**
 * Shows how many applications the student submitted to the research group of the application, with a
 * breakdown by state on hover. Clicking it filters the application list to this student. Renders nothing
 * if the server did not send the counts (they are only sent to staff on the single-application endpoints).
 */
const StudentApplicationCountBadge = (props: IStudentApplicationCountBadgeProps) => {
  const { application } = props

  // The application covers the list on small screens, so the link leads to the list there
  const isSmallScreen = useIsSmallerBreakpoint('md')
  const counts = application.studentApplicationCounts

  if (!counts) {
    return null
  }

  const total = getTotalApplicationCount(counts)
  const page = isSmallScreen ? '/applications' : `/applications/${application.applicationId}`

  return (
    <Tooltip>
      <TooltipTrigger
        render={<Link to={`${page}?student=${application.user.userId}`} className={classes.link} />}
      >
        {total} {pluralize('application', total)} in this group
      </TooltipTrigger>
      <TooltipPortal>
        <TooltipPositioner>
          <TooltipPopup variant='list'>
            <dl className={classes.counts}>
              {STUDENT_APPLICATION_COUNT_STATES.map((state) => (
                <div key={state}>
                  <dt>{formatApplicationState(state)}</dt>
                  <dd>{counts[state] ?? 0}</dd>
                </div>
              ))}
            </dl>
          </TooltipPopup>
        </TooltipPositioner>
      </TooltipPortal>
    </Tooltip>
  )
}

export default StudentApplicationCountBadge
