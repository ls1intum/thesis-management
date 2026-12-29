import { Link } from 'react-router'
import LabeledItem from '@/core/components/LabeledItem/LabeledItem'
import { GLOBAL_CONFIG } from '@/core/config/global'
import { Person } from '@/core/ui/Person'
import { Section } from '@/core/ui/Section'
import { Stack } from '@/core/ui/Stack'
import { LabeledText } from '@/core/ui/rich-text/LabeledText'
import uiClasses from '@/core/ui/ui.module.css'
import type { IInterviewee } from '@/interview/requests/responses/interview'

/** Who is interviewed, and what they wrote in their application. */
export const Applicant = ({ interviewee }: { interviewee: IInterviewee }) => {
  const { user, application } = interviewee
  const degree = user.studyDegree ?? ''

  return (
    <Section title='Application'>
      <Stack>
        <Person user={user} />
        <div className={uiClasses.fields}>
          <LabeledItem label='Study program' value={user.studyProgram ?? 'Unknown'} />
          <LabeledItem
            label='Degree'
            value={(GLOBAL_CONFIG.study_degrees[degree] ?? degree) || 'Unknown'}
          />
        </div>
        {application && (
          <>
            <LabeledText label='Motivation' value={application.motivation} />
            <LabeledText label='Interests' value={application.interests} />
            <LabeledText label='Projects' value={application.projects} />
            <LabeledText label='Special skills' value={application.specialSkills} />
            <Link to={`/applications/${application.applicationId}`}>
              Open the whole application
            </Link>
          </>
        )}
      </Stack>
    </Section>
  )
}
