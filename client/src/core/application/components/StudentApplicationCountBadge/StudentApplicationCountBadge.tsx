import { Badge, Group, Stack, Text, Tooltip } from '@mantine/core'
import { Link } from 'react-router'
import type { IApplication } from '@/core/application/requests/responses/application'
import { ApplicationStateColor } from '@/core/config/colors'
import { formatApplicationState } from '@/core/utils/format'
import {
  STUDENT_APPLICATION_COUNT_STATES,
  getTotalApplicationCount,
} from '@/core/application/components/StudentApplicationCountBadge/studentApplicationCounts'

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

  const counts = application.studentApplicationCounts

  if (!counts) {
    return null
  }

  const total = getTotalApplicationCount(counts)

  return (
    <Tooltip
      withArrow
      events={{ hover: true, focus: true, touch: false }}
      label={
        <Stack gap={6} py={4}>
          {STUDENT_APPLICATION_COUNT_STATES.map((state) => (
            <Group key={state} justify='space-between' gap='md' wrap='nowrap'>
              <Badge size='sm' color={ApplicationStateColor[state]}>
                {formatApplicationState(state)}
              </Badge>
              <Text size='sm' fw={700}>
                {counts[state] ?? 0}
              </Text>
            </Group>
          ))}
        </Stack>
      }
    >
      <Badge
        component={Link}
        to={`/applications/${application.applicationId}?student=${application.user.userId}`}
        variant='light'
        size='lg'
        style={{ cursor: 'pointer' }}
      >
        {total} {total === 1 ? 'application' : 'applications'} in this group
      </Badge>
    </Tooltip>
  )
}

export default StudentApplicationCountBadge
