import { XIcon } from '@phosphor-icons/react'
import { Button } from '@tumaet/ui-react'
import type {
  IApplicationsContext,
  IApplicationsSort,
} from '@/core/application/providers/ApplicationsProvider/context'
import { useApplicationsContext } from '@/core/application/providers/ApplicationsProvider/hooks'
import { ApplicationState } from '@/core/application/requests/responses/application'
import { thesisTypeOptions } from '@/core/config/options'
import { SearchFilters } from '@/core/ui/SearchFilters'
import { SelectField } from '@/core/ui/SelectField'
import { formatApplicationState, formatUser } from '@/core/utils/format'
import classes from './ApplicationsFilters.module.css'

/** Stands for all topics the user examines or supervises. */
const OWN_TOPICS = 'OWN_TOPICS'

const stateOptions = Object.values(ApplicationState).map((state) => ({
  value: state,
  label: formatApplicationState(state),
}))

const sortProps = ({ sort, setSort }: IApplicationsContext) => ({
  options: [
    { value: 'createdAt:desc', label: 'Newest first' },
    { value: 'createdAt:asc', label: 'Oldest first' },
  ],
  value: `${sort.column}:${sort.direction}`,
  onChange: (value: string) => {
    const [column, direction] = value.split(':')
    setSort({ column, direction } as IApplicationsSort)
  },
})

/** Search, filters and order of the surrounding `ApplicationsProvider`. */
const ApplicationsFilters = () => {
  const context = useApplicationsContext()
  const { topics, filters, setFilters, ownTopics, studentFilter } = context

  if (studentFilter) {
    return <StudentFilter />
  }

  const chooseTopics = (next: string[]) => {
    // "My topics" and single topics replace each other
    const chooseOwn = next.includes(OWN_TOPICS) && (!ownTopics.chosen || next.length === 1)
    setFilters((prev) => ({
      ...prev,
      topics: chooseOwn ? undefined : next.filter((topic) => topic !== OWN_TOPICS),
    }))
  }

  return (
    <SearchFilters
      search={{
        label: 'Search applications',
        value: filters.search ?? '',
        onChange: (search) => setFilters((prev) => ({ ...prev, search })),
      }}
      filters={[
        {
          label: 'State',
          options: stateOptions,
          value: filters.states ?? [],
          onChange: (states) =>
            setFilters((prev) => ({ ...prev, states: states as ApplicationState[] })),
        },
        {
          label: 'Thesis type',
          options: thesisTypeOptions(),
          value: filters.types ?? [],
          onChange: (types) => setFilters((prev) => ({ ...prev, types })),
        },
        {
          label: 'Topic',
          searchable: true,
          extra: {
            label: 'Suggested topics',
            hint: 'Students who suggest a topic of their own',
            short: 'suggested',
            allOthers: 'All topics',
            checked: filters.includeSuggestedTopics !== false,
            onChange: (includeSuggestedTopics) =>
              setFilters((prev) => ({ ...prev, includeSuggestedTopics })),
          },
          options: topics && [
            ...(ownTopics.available
              ? [{ value: OWN_TOPICS, label: 'My topics', pinned: true }]
              : []),
            ...topics.map(({ topicId, title }) => ({ value: topicId, label: title })),
          ],
          value: ownTopics.chosen ? [OWN_TOPICS] : (filters.topics ?? []),
          onChange: chooseTopics,
        },
      ]}
      sort={sortProps(context)}
    />
  )
}

/** Takes the place of the other filters, which do not apply to the applications of one student. */
const StudentFilter = () => {
  const context = useApplicationsContext()
  const { applications, studentFilter, clearStudentFilter } = context

  const student = applications?.content?.find(({ user }) => user.userId === studentFilter)?.user
  const name = student ? formatUser(student) : ''

  return (
    <div className={classes.student}>
      <p>
        All applications of <strong>{name || 'this student'}</strong> in your research group,
        whatever their state.
      </p>
      {clearStudentFilter && (
        <Button
          size='small'
          variant='outlined'
          severity='secondary'
          icon={<XIcon />}
          onClick={() => clearStudentFilter()}
        >
          Clear student filter
        </Button>
      )}
      <div className={classes.sort}>
        <SelectField label='Sort by' {...sortProps(context)} />
      </div>
    </div>
  )
}

export default ApplicationsFilters
