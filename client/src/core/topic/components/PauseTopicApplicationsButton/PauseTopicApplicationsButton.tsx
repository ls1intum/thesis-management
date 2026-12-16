import { use, useState } from 'react'
import { ActionIcon, Button, Group, Modal, Stack, Text, Tooltip } from '@mantine/core'
import { DateInput } from '@mantine/dates'
import { InfoIcon, PauseIcon, PlayIcon } from '@phosphor-icons/react'
import dayjs from 'dayjs'
import type { ITopic, ITopicOverview } from '@/core/topic/requests/responses/topic'
import { TopicState, toTopicOverview } from '@/core/topic/requests/responses/topic'
import { TopicsContext } from '@/core/topic/providers/TopicsProvider/context'
import { doRequest } from '@/core/requests/request'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { showSimpleError, showSimpleSuccess } from '@/core/utils/notification'

export const PAUSE_APPLICATIONS_INFO =
  'Paused topics are hidden from the topic list and do not accept new applications. ' +
  'Existing applications and interviews are not affected.'

interface IPauseTopicApplicationsButtonProps {
  topic: ITopicOverview
  size?: string
  // Icon-only buttons for table rows, labelled buttons elsewhere
  compact?: boolean
  onChange?: (topic: ITopic) => unknown
}

const PauseTopicApplicationsButton = (props: IPauseTopicApplicationsButtonProps) => {
  const { topic, size, compact = false, onChange } = props

  // Optional so the button also works outside the Manage Topics list, e.g. on the topic page
  const topicsContext = use(TopicsContext)

  const [modalOpened, setModalOpened] = useState(false)
  const [resumeDate, setResumeDate] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  if (topic.state !== TopicState.OPEN && topic.state !== TopicState.PAUSED) {
    return null
  }

  const paused = topic.state === TopicState.PAUSED
  const label = paused ? 'Resume applications' : 'Pause applications'

  const submit = async (action: 'pause' | 'resume', data?: { resumeAt: string | null }) => {
    setLoading(true)

    try {
      const response = await doRequest<ITopic>(`/v2/topics/${topic.topicId}/${action}`, {
        method: 'PUT',
        requiresAuth: true,
        data,
      })

      if (response.ok) {
        topicsContext?.updateTopic(toTopicOverview(response.data))
        onChange?.(response.data)
        setModalOpened(false)

        showSimpleSuccess(action === 'pause' ? 'Applications paused' : 'Applications resumed')
      } else {
        showSimpleError(getApiResponseErrorMessage(response))
      }
    } finally {
      setLoading(false)
    }
  }

  const onClick = () => {
    if (paused) {
      void submit('resume')
    } else {
      setResumeDate(null)
      setModalOpened(true)
    }
  }

  const tomorrow = dayjs().add(1, 'day').startOf('day').toDate()

  return (
    <Group gap={4} wrap='nowrap'>
      {compact ? (
        <Tooltip label={label} withArrow>
          <Button size={size} onClick={onClick} loading={loading} aria-label={label}>
            {paused ? <PlayIcon /> : <PauseIcon />}
          </Button>
        </Tooltip>
      ) : (
        <Button
          size={size}
          variant='outline'
          onClick={onClick}
          loading={loading}
          leftSection={paused ? <PlayIcon /> : <PauseIcon />}
        >
          {label}
        </Button>
      )}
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
      <Modal title='Pause Applications' opened={modalOpened} onClose={() => setModalOpened(false)}>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            // The topic accepts applications again at the start of the selected day in the user's time zone
            void submit('pause', {
              resumeAt: resumeDate ? dayjs(resumeDate).startOf('day').toISOString() : null,
            })
          }}
        >
          <Stack>
            <Text>{PAUSE_APPLICATIONS_INFO}</Text>
            <DateInput
              clearable
              minDate={tomorrow}
              label='Resume Date'
              description='Optional. The topic accepts applications again from the start of this day. Without a date, it stays paused until you resume applications.'
              valueFormat='YYYY-MM-DD'
              placeholder='Select resume date'
              value={resumeDate}
              onChange={setResumeDate}
            />
            <Button type='submit' loading={loading} fullWidth>
              Pause applications
            </Button>
          </Stack>
        </form>
      </Modal>
    </Group>
  )
}

export default PauseTopicApplicationsButton
