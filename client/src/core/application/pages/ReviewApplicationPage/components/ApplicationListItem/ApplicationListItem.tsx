import { Badge, Group, Stack, Text, Paper } from '@mantine/core'
import type { IApplication } from '@/core/application/requests/responses/application'
import { ApplicationStateColor } from '@/core/config/colors'
import { formatApplicationState, formatDateTime } from '@/core/utils/format'

interface IApplicationListItemProps {
  application: IApplication
  selected: boolean
  onClick: () => unknown
}

const ApplicationListItem = (props: IApplicationListItemProps) => {
  const { application, selected, onClick } = props

  return (
    <Paper
      onClick={onClick}
      p='md'
      style={{
        backgroundColor: selected
          ? 'var(--tumaet-ui-highlight-focus-background)'
          : 'var(--tumaet-ui-hover-background)',
        cursor: 'pointer',
      }}
    >
      <Stack gap='xs'>
        <Group wrap='nowrap'>
          <Text size='xl' fw='bold' truncate>
            {application.user.firstName} {application.user.lastName}
          </Text>
          <Badge color={ApplicationStateColor[application.state]} ml='auto'>
            {formatApplicationState(application.state)}
          </Badge>
        </Group>
        {application.topic && (
          <Text size='sm' truncate>
            Topic: {application.topic.title}
          </Text>
        )}
        <Text size='sm'>Submission Date: {formatDateTime(application.createdAt)}</Text>
      </Stack>
    </Paper>
  )
}

export default ApplicationListItem
