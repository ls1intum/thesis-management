import { useState } from 'react'
import { Button } from '@tumaet/ui-react'
import { usePageTitle } from '@/core/hooks/theme'
import TopicsFilters from '@/core/topic/components/TopicsFilters/TopicsFilters'
import ReplaceTopicModal from '@/core/topic/pages/ManageTopicsPage/components/ReplaceTopicModal/ReplaceTopicModal'
import { TopicList } from '@/core/topic/pages/ManageTopicsPage/components/TopicList/TopicList'
import TopicsProvider from '@/core/topic/providers/TopicsProvider/TopicsProvider'
import { TopicState } from '@/core/topic/requests/responses/topic'
import { PageHeader } from '@/core/ui/PageHeader'
import { Stack } from '@/core/ui/Stack'

const ManageTopicsPage = () => {
  usePageTitle('Manage topics')

  const [editingTopicId, setEditingTopicId] = useState<string>()
  const [createTopicModal, setCreateTopicModal] = useState(false)

  return (
    <TopicsProvider limit={20} states={[TopicState.OPEN, TopicState.PAUSED]}>
      <Stack className='tumaet-ui-root'>
        <PageHeader
          title='Manage topics'
          actions={
            <Button size='small' onClick={() => setCreateTopicModal(true)}>
              Create topic
            </Button>
          }
        />
        <TopicsFilters />
        <TopicList onEdit={setEditingTopicId} />
      </Stack>
      <ReplaceTopicModal opened={createTopicModal} onClose={() => setCreateTopicModal(false)} />
      <ReplaceTopicModal
        opened={Boolean(editingTopicId)}
        onClose={() => setEditingTopicId(undefined)}
        topicId={editingTopicId}
      />
    </TopicsProvider>
  )
}

export default ManageTopicsPage
