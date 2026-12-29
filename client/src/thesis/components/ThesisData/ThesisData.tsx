import LabeledItem from '@/core/components/LabeledItem/LabeledItem'
import ResearchGroupLink from '@/core/group/components/ResearchGroupLink/ResearchGroupLink'
import { useUser } from '@/core/hooks/authentication'
import { PersonList } from '@/core/ui/PersonList'
import { LabeledText } from '@/core/ui/rich-text/LabeledText'
import { Stack } from '@/core/ui/Stack'
import uiClasses from '@/core/ui/ui.module.css'
import type { IMinimalUser } from '@/core/user/requests/responses/user'
import { formatDate, formatThesisType, pluralize } from '@/core/utils/format'
import ThesisCommentsForm from '@/thesis/components/ThesisCommentsForm/ThesisCommentsForm'
import ThesisCommentsList from '@/thesis/components/ThesisCommentsList/ThesisCommentsList'
import { ThesisStateTag } from '@/thesis/components/ThesisStateTag/ThesisStateTag'
import ThesisCommentsProvider from '@/thesis/providers/ThesisCommentsProvider/ThesisCommentsProvider'
import { useThesisAccess } from '@/thesis/providers/ThesisProvider/hooks'
import type { IPublishedThesis, IThesis } from '@/thesis/requests/responses/thesis'
import { isThesis } from '@/thesis/requests/responses/thesis'
import { canReadThesisComments } from '@/thesis/utils/thesis'
import classes from './ThesisData.module.css'

interface IThesisDataProps {
  thesis: IThesis | IPublishedThesis
  additionalInformation?: Array<'abstract' | 'info' | 'state' | 'keywords' | 'supervisor-comments'>
}

/** People, dates and texts of a thesis. */
const ThesisData = ({ thesis, additionalInformation = [] }: IThesisDataProps) => {
  const access = useThesisAccess(thesis)
  const user = useUser()

  // A published thesis has less to show
  const fullThesis = isThesis(thesis) ? thesis : undefined
  const keywords = fullThesis?.keywords ?? []

  const people = (role: string, users: IMinimalUser[] = []) =>
    users.length > 0 && (
      <LabeledItem
        label={pluralize(role, users.length)}
        value={<PersonList users={users} withUniversityId />}
      />
    )

  return (
    <Stack>
      <div className={uiClasses.fields}>
        {people('Student', thesis.students)}
        {people('Supervisor', thesis.supervisors)}
        {people('Examiner', thesis.examiners)}
        <LabeledItem
          label='Research group'
          value={<ResearchGroupLink group={thesis.researchGroup} />}
        />
        <LabeledItem label='Thesis type' value={formatThesisType(thesis.type)} />
        {thesis.startDate && <LabeledItem label='Start' value={formatDate(thesis.startDate)} />}
        {thesis.endDate && <LabeledItem label='End' value={formatDate(thesis.endDate)} />}
        {additionalInformation.includes('keywords') && keywords.length > 0 && (
          <LabeledItem label='Keywords' value={keywords.join(', ')} />
        )}
        {additionalInformation.includes('state') && fullThesis && (
          <LabeledItem label='State' value={<ThesisStateTag state={fullThesis.state} />} />
        )}
      </div>
      {additionalInformation.includes('abstract') && (
        <LabeledText label='Abstract' value={thesis.abstractText} />
      )}
      {additionalInformation.includes('info') && fullThesis && (
        <LabeledText label='Additional information' value={fullThesis.infoText} />
      )}
      {additionalInformation.includes('supervisor-comments') &&
        access.supervisor &&
        fullThesis &&
        canReadThesisComments(fullThesis, user) && (
          <ThesisCommentsProvider limit={10} thesis={fullThesis} commentType='SUPERVISOR'>
            <section className={classes.comments} aria-labelledby='supervisor-comments'>
              <h3 id='supervisor-comments'>Internal comments</h3>
              <p>Not visible to students.</p>
              <ThesisCommentsList />
              <ThesisCommentsForm />
            </section>
          </ThesisCommentsProvider>
        )}
    </Stack>
  )
}

export default ThesisData
