import LabeledItem from '@/core/components/LabeledItem/LabeledItem'
import type { ITopic } from '@/core/topic/requests/responses/topic'
import { PersonList } from '@/core/ui/PersonList'
import { Section } from '@/core/ui/Section'
import { Stack } from '@/core/ui/Stack'
import { pluralize } from '@/core/utils/format'

/** What the interview is about, and with whom. */
export const ThesisTopic = ({ topic }: { topic: ITopic }) => {
  const supervisors = topic.supervisors ?? []
  const examiners = topic.examiners ?? []

  return (
    <Section title='Thesis topic'>
      <Stack>
        <LabeledItem label='Title' value={topic.title} />
        <LabeledItem label='Research group' value={topic.researchGroup.name} />
        {supervisors.length > 0 && (
          <LabeledItem
            label={pluralize('Supervisor', supervisors.length)}
            value={<PersonList users={supervisors} />}
          />
        )}
        {examiners.length > 0 && (
          <LabeledItem
            label={pluralize('Examiner', examiners.length)}
            value={<PersonList users={examiners} />}
          />
        )}
      </Stack>
    </Section>
  )
}
