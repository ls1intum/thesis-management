import { useRef, useState } from 'react'
import { DotsThreeIcon, PencilSimpleIcon } from '@phosphor-icons/react'
import {
  Button,
  Menu,
  MenuItem,
  MenuPopup,
  MenuPortal,
  MenuPositioner,
  MenuTrigger,
} from '@tumaet/ui-react'
import { PauseTopicApplicationsModal } from '@/core/topic/components/PauseTopicApplicationsModal/PauseTopicApplicationsModal'
import { useTopicApplications } from '@/core/topic/components/PauseTopicApplicationsModal/useTopicApplications'
import { CloseTopicModal } from '@/core/topic/pages/ManageTopicsPage/components/CloseTopicModal/CloseTopicModal'
import type { ITopicOverview } from '@/core/topic/requests/responses/topic'
import { TopicState } from '@/core/topic/requests/responses/topic'
import { Row } from '@/core/ui/Row'

interface ITopicActionsProps {
  topic: ITopicOverview
  onEdit: (topicId: string) => void
}

export const TopicActions = ({ topic, onEdit }: ITopicActionsProps) => {
  const [dialog, setDialog] = useState<'pause' | 'close'>()
  const { loading, resume } = useTopicApplications(topic)
  const menuButton = useRef<HTMLButtonElement>(null)

  if (topic.state === TopicState.CLOSED) {
    return null
  }

  return (
    <>
      <Row>
        <Button
          size='small'
          variant='outlined'
          severity='secondary'
          icon={<PencilSimpleIcon />}
          aria-label={`Edit ${topic.title}`}
          onClick={() => onEdit(topic.topicId)}
        >
          Edit
        </Button>
        <Menu>
          <MenuTrigger
            ref={menuButton}
            render={
              <Button
                size='small'
                variant='text'
                severity='secondary'
                icon={<DotsThreeIcon weight='bold' size={20} />}
                loading={loading}
              />
            }
            aria-label={`More actions for ${topic.title}`}
          />
          <MenuPortal>
            <MenuPositioner align='end'>
              <MenuPopup>
                {topic.state === TopicState.OPEN && (
                  <MenuItem onClick={() => setDialog('pause')}>Pause applications</MenuItem>
                )}
                {topic.state === TopicState.PAUSED && (
                  <MenuItem onClick={() => void resume()}>Resume applications</MenuItem>
                )}
                <MenuItem onClick={() => setDialog('close')}>
                  {topic.state === TopicState.DRAFT ? 'Close draft' : 'Close topic'}
                </MenuItem>
              </MenuPopup>
            </MenuPositioner>
          </MenuPortal>
        </Menu>
      </Row>
      <PauseTopicApplicationsModal
        topic={topic}
        opened={dialog === 'pause'}
        onClose={() => setDialog(undefined)}
        finalFocus={menuButton}
      />
      <CloseTopicModal
        topic={topic}
        opened={dialog === 'close'}
        onClose={() => setDialog(undefined)}
        finalFocus={menuButton}
      />
    </>
  )
}
