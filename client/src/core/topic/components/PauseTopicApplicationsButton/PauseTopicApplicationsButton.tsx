import { useState } from 'react'
import { ActionIcon, Button, Group, Tooltip } from '@mantine/core'
import { InfoIcon, PauseIcon, PlayIcon } from '@phosphor-icons/react'
import type { ITopic, ITopicOverview } from '@/core/topic/requests/responses/topic'
import { TopicState } from '@/core/topic/requests/responses/topic'
import { PAUSE_APPLICATIONS_INFO } from '@/core/topic/components/PauseTopicApplicationsModal/info'
import { PauseTopicApplicationsModal } from '@/core/topic/components/PauseTopicApplicationsModal/PauseTopicApplicationsModal'
import { useTopicApplications } from '@/core/topic/components/PauseTopicApplicationsModal/useTopicApplications'

interface IPauseTopicApplicationsButtonProps {
  topic: ITopicOverview
  onChange?: (topic: ITopic) => unknown
}

const PauseTopicApplicationsButton = (props: IPauseTopicApplicationsButtonProps) => {
  const { topic, onChange } = props

  const [modalOpened, setModalOpened] = useState(false)
  const { loading, resume } = useTopicApplications(topic, onChange)

  if (topic.state !== TopicState.OPEN && topic.state !== TopicState.PAUSED) {
    return null
  }

  const paused = topic.state === TopicState.PAUSED

  return (
    <Group gap={4} wrap='nowrap'>
      <Button
        variant='outline'
        onClick={() => (paused ? void resume() : setModalOpened(true))}
        loading={loading}
        leftSection={paused ? <PlayIcon /> : <PauseIcon />}
      >
        {paused ? 'Resume applications' : 'Pause applications'}
      </Button>
      <Tooltip
        label={PAUSE_APPLICATIONS_INFO}
        multiline
        w={300}
        withArrow
        events={{ hover: true, focus: true, touch: false }}
      >
        <ActionIcon variant='subtle' color='gray' size='sm' aria-label='About pausing applications'>
          <InfoIcon size={16} />
        </ActionIcon>
      </Tooltip>
      <PauseTopicApplicationsModal
        topic={topic}
        opened={modalOpened}
        onClose={() => setModalOpened(false)}
        onChange={onChange}
      />
    </Group>
  )
}

export default PauseTopicApplicationsButton
