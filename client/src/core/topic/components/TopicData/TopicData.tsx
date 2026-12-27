import LabeledItem from '@/core/components/LabeledItem/LabeledItem'
import ResearchGroupLink from '@/core/group/components/ResearchGroupLink/ResearchGroupLink'
import type { ITopic } from '@/core/topic/requests/responses/topic'
import { PersonList } from '@/core/ui/PersonList'
import { Stack } from '@/core/ui/Stack'
import { LabeledText } from '@/core/ui/rich-text/LabeledText'
import uiClasses from '@/core/ui/ui.module.css'
import { formatDate, formatThesisType, pluralize } from '@/core/utils/format'

interface ITopicDataProps {
  topic: ITopic
}

/** People, dates and texts of a topic. */
const TopicData = ({ topic }: ITopicDataProps) => {
  const types = topic.thesisTypes ?? []
  const examiners = topic.examiners ?? []
  const supervisors = topic.supervisors ?? []

  return (
    <Stack>
      <div className={uiClasses.fields}>
        <LabeledItem
          label={pluralize('Examiner', examiners.length)}
          value={<PersonList users={examiners} />}
        />
        <LabeledItem
          label={pluralize('Supervisor', supervisors.length)}
          value={<PersonList users={supervisors} />}
        />
        <LabeledItem
          label='Research group'
          value={<ResearchGroupLink group={topic.researchGroup} />}
        />
        <LabeledItem
          label={pluralize('Thesis type', types.length || 1)}
          value={types.map((type) => formatThesisType(type)).join(', ') || 'Any'}
        />
        <LabeledItem
          label={topic.publishedAt ? 'Published' : 'Created'}
          value={formatDate(topic.publishedAt ?? topic.createdAt)}
        />
      </div>
      <LabeledText label='Problem statement' value={topic.problemStatement} />
      {topic.requirements && <LabeledText label='Requirements' value={topic.requirements} />}
      {topic.goals && <LabeledText label='Goals' value={topic.goals} />}
      {topic.references && <LabeledText label='References' value={topic.references} />}
    </Stack>
  )
}

export default TopicData
