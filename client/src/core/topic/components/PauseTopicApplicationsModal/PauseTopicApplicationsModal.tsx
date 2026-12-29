import type { RefObject } from 'react'
import { useState } from 'react'
import { Button } from '@tumaet/ui-react'
import type { ITopic, ITopicOverview } from '@/core/topic/requests/responses/topic'
import { DateField } from '@/core/ui/DateField'
import { Modal, ModalBody } from '@/core/ui/Modal'
import { PAUSE_APPLICATIONS_INFO } from './info'
import { useTopicApplications } from './useTopicApplications'

interface IPauseTopicApplicationsModalProps {
  topic: ITopicOverview
  opened: boolean
  onClose: () => void
  onChange?: (topic: ITopic) => unknown
  finalFocus?: RefObject<HTMLElement | null>
}

export const PauseTopicApplicationsModal = (props: IPauseTopicApplicationsModalProps) => {
  const { topic, opened, onClose, onChange, finalFocus } = props

  return (
    <Modal title='Pause applications' opened={opened} onClose={onClose} finalFocus={finalFocus}>
      <PauseForm topic={topic} onClose={onClose} onChange={onChange} />
    </Modal>
  )
}

type PauseFormProps = Pick<IPauseTopicApplicationsModalProps, 'topic' | 'onClose' | 'onChange'>

const PauseForm = ({ topic, onClose, onChange }: PauseFormProps) => {
  const { loading, pause } = useTopicApplications(topic, onChange)
  // The topic accepts applications again at the start of this day in the time zone of the user
  const [resumeDate, setResumeDate] = useState<Date | null>(null)

  const today = new Date()
  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1)

  const submit = async () => {
    if (await pause(resumeDate?.toISOString() ?? null)) {
      onClose()
    }
  }

  return (
    <ModalBody
      onSubmit={() => void submit()}
      actions={
        <Button type='submit' loading={loading}>
          Pause applications
        </Button>
      }
    >
      <p>{PAUSE_APPLICATIONS_INFO}</p>
      <DateField
        label='Resume date'
        hint='Optional. The topic accepts applications again from the start of this day. Without a date, it stays paused until you resume applications.'
        min={tomorrow}
        value={resumeDate}
        onChange={setResumeDate}
      />
    </ModalBody>
  )
}
