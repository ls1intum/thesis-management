import { Message } from '@tumaet/ui-react'
import { useTopic } from '@/core/hooks/fetcher'
import { Loading } from '@/core/ui/Loading'
import { Modal, ModalBody } from '@/core/ui/Modal'
import { TopicForm } from './TopicForm'

interface IReplaceTopicModalProps {
  opened: boolean
  onClose: () => void
  /** Topic to edit. Without it, a new one is created. */
  topicId?: string
}

/** Dialog to create a topic, or to edit a topic or a draft. */
const ReplaceTopicModal = ({ opened, onClose, topicId }: IReplaceTopicModalProps) => (
  <Modal
    title={topicId ? 'Edit topic' : 'Create topic'}
    size='medium'
    opened={opened}
    onClose={onClose}
    closeOnOutsideClick={false}
  >
    {topicId ? <EditTopic topicId={topicId} onClose={onClose} /> : <TopicForm onClose={onClose} />}
  </Modal>
)

/** The list of topics does not contain the texts, so the topic is loaded first. */
const EditTopic = ({ topicId, onClose }: { topicId: string; onClose: () => void }) => {
  const topic = useTopic(topicId)

  if (topic) {
    return <TopicForm topic={topic} onClose={onClose} />
  }

  return (
    <ModalBody>
      {topic === false ? (
        <Message severity='error'>
          The topic could not be loaded. Close this dialog and try again.
        </Message>
      ) : (
        <Loading>Loading the topic</Loading>
      )}
    </ModalBody>
  )
}

export default ReplaceTopicModal
