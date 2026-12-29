import { useEffect, useRef } from 'react'
import { EmptyState } from '@tumaet/ui-react'
import { ApplicationStateTag } from '@/core/application/components/ApplicationStateTag/ApplicationStateTag'
import { formatAge } from '@/core/application/pages/ReviewApplicationPage/formatAge'
import { useApplicationsContext } from '@/core/application/providers/ApplicationsProvider/hooks'
import type { IApplication } from '@/core/application/requests/responses/application'
import { ListPaginator } from '@/core/ui/ListPaginator'
import { Loading } from '@/core/ui/Loading'
import { formatDateTime, formatUser } from '@/core/utils/format'
import classes from './ApplicationsList.module.css'

interface IApplicationsListProps {
  selected: IApplication | undefined
  onSelect: (application: IApplication) => void
  onPageChange: (page: number) => void
  /** Application that gets the focus from the start, after coming back from it. */
  focusedId?: string
}

/** The applications of the surrounding `ApplicationsProvider`, to choose one of them. */
const ApplicationsList = (props: IApplicationsListProps) => {
  const { selected, onSelect, onPageChange, focusedId } = props

  const { applications, isLoading, filters, studentFilter, page, limit } = useApplicationsContext()
  const content = applications?.content ?? []

  const focused = useRef<HTMLButtonElement>(null)
  useEffect(() => focused.current?.focus(), [])

  // Moves along with the selection, so that the arrow keys up and down keep working
  const items = useRef<HTMLUListElement>(null)
  const hasFocus = useRef(false)
  useEffect(() => {
    if (hasFocus.current) {
      items.current?.querySelector<HTMLElement>('[aria-current]')?.focus()
    }
  }, [selected?.applicationId])

  // Repeating the state that everybody filters by would only distract
  const filteredState =
    !studentFilter && filters.states?.length === 1 ? filters.states[0] : undefined

  if (!applications || (isLoading && content.length === 0)) {
    return <Loading>Loading applications</Loading>
  }

  if (content.length === 0) {
    return (
      <EmptyState
        variant='plain'
        title='No applications found'
        description={studentFilter ? undefined : 'Change or remove filters to see others.'}
      />
    )
  }

  return (
    <>
      <ul
        ref={items}
        className={classes.items}
        aria-label='Applications'
        aria-busy={isLoading}
        onFocus={() => {
          hasFocus.current = true
        }}
        onBlur={() => {
          hasFocus.current = false
        }}
      >
        {content.map((application) => (
          <li key={application.applicationId}>
            <button
              type='button'
              ref={application.applicationId === focusedId ? focused : undefined}
              className={classes.item}
              data-application={application.applicationId}
              aria-current={application.applicationId === selected?.applicationId || undefined}
              onClick={(event) => {
                // Safari does not focus a button that is clicked
                event.currentTarget.focus()
                onSelect(application)
              }}
            >
              <span className={classes.name}>
                {formatUser(application.user) || 'Unknown person'}
              </span>
              <time
                className={classes.age}
                dateTime={application.createdAt}
                title={formatDateTime(application.createdAt)}
              >
                {formatAge(application.createdAt)}
              </time>
              <span className={classes.topic}>
                {application.topic?.title ?? `Suggested: ${application.thesisTitle ?? ''}`}
              </span>
              {application.state !== filteredState && (
                <span className={classes.state}>
                  <ApplicationStateTag state={application.state} />
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
      <ListPaginator
        hideSingleTotal
        label='Pages of the applications'
        total={applications.totalElements}
        page={page}
        pageSize={limit}
        onPageChange={onPageChange}
      />
      <p className={classes.tip}>The arrow keys also lead through the applications.</p>
    </>
  )
}

export default ApplicationsList
