import { useState } from 'react'
import { Button } from '@tumaet/ui-react'
import { PauseIcon, PlayIcon } from '@phosphor-icons/react'
import type { ITopic, ITopicOverview } from '@/core/topic/requests/responses/topic'
import { TopicState } from '@/core/topic/requests/responses/topic'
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
    <>
      <Button
        variant='outlined'
        onClick={() => (paused ? void resume() : setModalOpened(true))}
        loading={loading}
        icon={paused ? <PlayIcon /> : <PauseIcon />}
      >
        {paused ? 'Resume applications' : 'Pause applications'}
      </Button>
      <PauseTopicApplicationsModal
        topic={topic}
        opened={modalOpened}
        onClose={() => setModalOpened(false)}
        onChange={onChange}
      />
    </>
  )
}

export default PauseTopicApplicationsButton
