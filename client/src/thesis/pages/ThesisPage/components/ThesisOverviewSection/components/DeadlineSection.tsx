import { Link } from 'react-router'
import { Section } from '@/core/ui/Section'
import { Stack } from '@/core/ui/Stack'
import { formatDate, formatDateTime } from '@/core/utils/format'
import { ThesisDeadline } from '@/thesis/components/ThesisDeadline/ThesisDeadline'
import { reachedAt } from '@/thesis/pages/ThesisPage/phases'
import { useLoadedThesisContext } from '@/thesis/providers/ThesisProvider/hooks'
import { ThesisState } from '@/thesis/requests/responses/thesis'
import { isThesisClosed } from '@/thesis/utils/thesis'
import classes from '../ThesisOverviewSection.module.css'

const DeadlineSection = () => {
  const { thesis, access } = useLoadedThesisContext()

  const now = new Date()
  const [nextPresentation] = (thesis.presentations ?? [])
    .map(({ scheduledAt }) => new Date(scheduledAt))
    .filter((date) => date >= now)
    .sort((a, b) => a.getTime() - b.getTime())

  const facts = [
    ['Started', formatDate(thesis.startDate)],
    ['Submitted', formatDate(reachedAt(thesis, ThesisState.SUBMITTED))],
    ['Next presentation', formatDateTime(nextPresentation)],
  ].filter(([, date]) => date)

  const canSetDates =
    access.configuration && !isThesisClosed(thesis) && (!thesis.startDate || !thesis.endDate)

  return (
    <Section title='Submission deadline'>
      <Stack gap='sm'>
        <ThesisDeadline thesis={thesis} />
        {canSetDates && (
          <Link to={`/theses/${thesis.thesisId}/configuration`}>Set the dates of the thesis</Link>
        )}
        {facts.length > 0 && (
          <dl className={classes.facts}>
            {facts.map(([label, date]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{date}</dd>
              </div>
            ))}
          </dl>
        )}
      </Stack>
    </Section>
  )
}

export default DeadlineSection
