import { EmptyState, Message, Tag } from '@tumaet/ui-react'
import { Link } from 'react-router'
import { CardList, ListCard } from '@/core/ui/CardList'
import { ListPaginator } from '@/core/ui/ListPaginator'
import { Loading } from '@/core/ui/Loading'
import { Section } from '@/core/ui/Section'
import { Stack } from '@/core/ui/Stack'
import type { PaginationResponse } from '@/core/requests/responses/pagination'
import { pluralize } from '@/core/utils/format'
import type { IInterviewProcess } from '@/interview/requests/responses/interview'
import { InterviewState } from '@/interview/requests/responses/interview'
import classes from './InterviewProcessList.module.css'

interface IInterviewProcessListProps {
  processes: PaginationResponse<IInterviewProcess> | 'failed' | undefined
  isLoading: boolean
  page: number
  pageSize: number
  onPageChange: (page: number) => void
}

export const InterviewProcessList = (props: IInterviewProcessListProps) => {
  const { processes, isLoading, page, pageSize, onPageChange } = props

  if (!processes) {
    return (
      <Section>
        <Loading>Loading interview processes</Loading>
      </Section>
    )
  }

  if (processes === 'failed') {
    return (
      <Message severity='error'>
        The interview processes could not be loaded. Reload the page to try again.
      </Message>
    )
  }

  const content = processes.content ?? []

  if (content.length === 0) {
    return (
      <Section>
        <EmptyState
          variant='plain'
          title='No interview processes yet'
          description='Create one for a topic and choose whom you want to interview. You can also add interviewees while you review applications.'
        />
      </Section>
    )
  }

  return (
    <Stack>
      <CardList label='Interview processes' busy={isLoading}>
        {content.map((process) => (
          <InterviewProcessCard key={process.interviewProcessId} process={process} />
        ))}
      </CardList>
      <ListPaginator
        hideSingleTotal
        label='Pages of the interview processes'
        total={processes.totalElements}
        page={page}
        pageSize={pageSize}
        onPageChange={onPageChange}
      />
    </Stack>
  )
}

const STATES = [
  InterviewState.UNCONTACTED,
  InterviewState.INVITED,
  InterviewState.SCHEDULED,
  InterviewState.COMPLETED,
]

const InterviewProcessCard = ({ process }: { process: IInterviewProcess }) => {
  const total = process.totalInterviewees
  const states = STATES.map((state) => ({ state, count: process.statesNumbers?.[state] ?? 0 }))

  return (
    <ListCard
      title={<Link to={`/interviews/${process.interviewProcessId}`}>{process.topicTitle}</Link>}
      details={
        <div className={classes.details}>
          {total > 0 ? `${total} ${pluralize('interviewee', total)}` : 'No interviewees yet'}
          {process.completed && <Tag size='sm'>Process completed</Tag>}
        </div>
      }
    >
      {total > 0 && (
        <div className={classes.progress}>
          <div className={classes.bar} aria-hidden>
            {states.map(({ state, count }) => (
              <span key={state} data-state={state} style={{ flexGrow: count }} />
            ))}
          </div>
          <ul className={classes.legend} aria-label='Progress'>
            {states.map(({ state, count }) => (
              <li key={state} data-state={state}>
                <strong>{count}</strong> {state}
              </li>
            ))}
          </ul>
        </div>
      )}
    </ListCard>
  )
}
