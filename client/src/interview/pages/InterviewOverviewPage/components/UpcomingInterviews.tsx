import { EmptyState, Message } from '@tumaet/ui-react'
import { Link } from 'react-router'
import { CustomAvatar } from '@/core/components/CustomAvatar/CustomAvatar'
import { Loading } from '@/core/ui/Loading'
import { Section } from '@/core/ui/Section'
import { formatUser } from '@/core/utils/format'
import InterviewSlotInformation from '@/interview/components/InterviewSlotInformation/InterviewSlotInformation'
import type { IUpcomingInterview } from '@/interview/requests/responses/interview'
import classes from './UpcomingInterviews.module.css'

interface IUpcomingInterviewsProps {
  interviews: IUpcomingInterview[] | 'failed' | undefined
}

/** Booked interviews that are still to come, the next one first. */
export const UpcomingInterviews = ({ interviews }: IUpcomingInterviewsProps) => {
  if (!interviews) {
    return (
      <Section title='Upcoming interviews'>
        <Loading>Loading interviews</Loading>
      </Section>
    )
  }

  if (interviews === 'failed') {
    return (
      <Section title='Upcoming interviews'>
        <Message severity='error'>
          The interviews could not be loaded. Reload the page to try again.
        </Message>
      </Section>
    )
  }

  if (interviews.length === 0) {
    return (
      <Section title='Upcoming interviews'>
        <EmptyState
          variant='plain'
          headingLevel={3}
          title='No upcoming interviews'
          description='Interviews appear here as soon as somebody has booked a slot.'
        />
      </Section>
    )
  }

  const startOf = ({ slot }: IUpcomingInterview) => new Date(slot.startDate).getTime()

  return (
    <Section title='Upcoming interviews' flush>
      <ul className={classes.list}>
        {[...interviews]
          .sort((a, b) => startOf(a) - startOf(b))
          .map((interview) => (
            <UpcomingInterview key={interview.slot.slotId} interview={interview} />
          ))}
      </ul>
    </Section>
  )
}

const UpcomingInterview = ({ interview }: { interview: IUpcomingInterview }) => {
  const { interviewProcessId, topicTitle, slot } = interview

  if (!slot.bookedBy) {
    return null
  }

  const { intervieweeId, user } = slot.bookedBy

  return (
    <li className={classes.interview}>
      <CustomAvatar user={user} />
      <div className={classes.text}>
        <Link
          to={`/interviews/${interviewProcessId}/interviewee/${intervieweeId}`}
          className={classes.name}
        >
          {formatUser(user) || 'Unknown person'}
        </Link>
        <div className={classes.topic}>{topicTitle}</div>
        <div className={classes.slot}>
          <InterviewSlotInformation slot={slot} />
        </div>
      </div>
    </li>
  )
}
