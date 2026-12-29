import LabeledItem from '@/core/components/LabeledItem/LabeledItem'
import ResearchGroupLink from '@/core/group/components/ResearchGroupLink/ResearchGroupLink'
import type { ITopic } from '@/core/topic/requests/responses/topic'
import { PersonList } from '@/core/ui/PersonList'
import { Section } from '@/core/ui/Section'
import { formatDate, formatThesisType, pluralize } from '@/core/utils/format'
import classes from './TopicDetails.module.css'

/** What a student has to know before applying, next to the description of the topic. */
export const TopicDetails = ({ topic }: { topic: ITopic }) => {
  const types = topic.thesisTypes ?? []
  const examiners = topic.examiners ?? []
  const supervisors = topic.supervisors ?? []

  return (
    <Section title='Details'>
      <div className={classes.details}>
        <LabeledItem
          label='Research group'
          value={<ResearchGroupLink group={topic.researchGroup} />}
        />
        <LabeledItem
          label={pluralize('Thesis type', types.length || 1)}
          value={types.map((type) => formatThesisType(type)).join(', ') || 'Any'}
        />
        {topic.applicationDeadline && (
          <LabeledItem label='Apply by' value={formatDate(topic.applicationDeadline)} />
        )}
        {topic.intendedStart && (
          <LabeledItem label='Intended start' value={formatDate(topic.intendedStart)} />
        )}
        {examiners.length > 0 && (
          <LabeledItem
            label={pluralize('Examiner', examiners.length)}
            value={<PersonList users={examiners} />}
          />
        )}
        {supervisors.length > 0 && (
          <LabeledItem
            label={pluralize('Supervisor', supervisors.length)}
            value={<PersonList users={supervisors} />}
          />
        )}
        {topic.publishedAt ? (
          <LabeledItem label='Published' value={formatDate(topic.publishedAt)} />
        ) : (
          <LabeledItem label='Created' value={formatDate(topic.createdAt)} />
        )}
      </div>
    </Section>
  )
}
