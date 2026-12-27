import type { RefObject } from 'react'
import { useState } from 'react'
import { Button } from '@tumaet/ui-react'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { useTopicsContext } from '@/core/topic/providers/TopicsProvider/hooks'
import type { ITopic, ITopicOverview } from '@/core/topic/requests/responses/topic'
import { TopicState, toTopicOverview } from '@/core/topic/requests/responses/topic'
import { CheckboxField } from '@/core/ui/CheckboxField'
import { Modal, ModalBody } from '@/core/ui/Modal'
import { SelectField } from '@/core/ui/SelectField'
import { showSimpleError, showSimpleSuccess } from '@/core/utils/notification'

const REASONS = [
  { value: 'TOPIC_FILLED', label: 'Topic was filled' },
  { value: 'TOPIC_OUTDATED', label: 'Topic is outdated' },
] as const

type CloseReason = (typeof REASONS)[number]['value']

interface ICloseTopicModalProps {
  topic: ITopicOverview
  opened: boolean
  onClose: () => void
  finalFocus?: RefObject<HTMLElement | null>
}

export const CloseTopicModal = ({ topic, opened, onClose, finalFocus }: ICloseTopicModalProps) => (
  <Modal
    title={topic.state === TopicState.DRAFT ? 'Close draft' : 'Close topic'}
    opened={opened}
    onClose={onClose}
    finalFocus={finalFocus}
  >
    <CloseForm topic={topic} onClose={onClose} />
  </Modal>
)

const CloseForm = ({ topic, onClose }: Pick<ICloseTopicModalProps, 'topic' | 'onClose'>) => {
  const { updateTopic } = useTopicsContext()
  const [reason, setReason] = useState<CloseReason>('TOPIC_FILLED')
  const [notifyUser, setNotifyUser] = useState(true)
  const [loading, setLoading] = useState(false)

  const isDraft = topic.state === TopicState.DRAFT

  const submit = async () => {
    setLoading(true)

    try {
      const response = await doRequest<ITopic>(`/v2/topics/${topic.topicId}`, {
        method: 'DELETE',
        requiresAuth: true,
        data: { notifyUser, reason },
      })

      if (response.ok) {
        onClose()
        updateTopic(toTopicOverview(response.data))
        showSimpleSuccess('Topic closed successfully')
      } else {
        showSimpleError(getApiResponseErrorMessage(response))
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <ModalBody
      onSubmit={() => void submit()}
      actions={
        <Button type='submit' severity='danger' loading={loading}>
          {isDraft ? 'Close draft' : 'Close topic'}
        </Button>
      }
    >
      {isDraft ? (
        <p>Are you sure you want to close this draft?</p>
      ) : (
        <>
          <p>
            Are you sure you want to close this topic? This will reject all applications for the
            topic and complete existing interview processes.
          </p>
          <SelectField label='Reason' options={REASONS} value={reason} onChange={setReason} />
          <CheckboxField label='Notify students' checked={notifyUser} onChange={setNotifyUser} />
        </>
      )}
    </ModalBody>
  )
}
