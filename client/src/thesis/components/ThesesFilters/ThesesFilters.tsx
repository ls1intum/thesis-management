import { thesisTypeOptions } from '@/core/config/options'
import { SearchFilters } from '@/core/ui/SearchFilters'
import { formatThesisState } from '@/core/utils/format'
import type { IThesesSort } from '@/thesis/providers/ThesesProvider/context'
import { useThesesContext } from '@/thesis/providers/ThesesProvider/hooks'
import { ThesisState } from '@/thesis/requests/responses/thesis'

const SORT_OPTIONS = [
  { value: 'startDate:asc', label: 'Start date, earliest first' },
  { value: 'startDate:desc', label: 'Start date, latest first' },
  { value: 'endDate:asc', label: 'Deadline, earliest first' },
  { value: 'endDate:desc', label: 'Deadline, latest first' },
  { value: 'createdAt:desc', label: 'Created, newest first' },
  { value: 'createdAt:asc', label: 'Created, oldest first' },
]

const stateOptions = Object.values(ThesisState).map((state) => ({
  value: state,
  label: formatThesisState(state),
}))

/** Search, filters and order of the surrounding `ThesesProvider`. */
const ThesesFilters = () => {
  const { filters, setFilters, sort, setSort } = useThesesContext()

  return (
    <SearchFilters
      search={{
        label: 'Search theses',
        value: filters.search ?? '',
        onChange: (search) => setFilters((prev) => ({ ...prev, search })),
      }}
      filters={[
        {
          label: 'State',
          options: stateOptions,
          value: filters.states ?? [],
          onChange: (states) =>
            setFilters((prev) => ({ ...prev, states: states as ThesisState[] })),
        },
        {
          label: 'Thesis type',
          options: thesisTypeOptions(),
          value: filters.types ?? [],
          onChange: (types) => setFilters((prev) => ({ ...prev, types })),
        },
      ]}
      sort={{
        options: SORT_OPTIONS,
        value: `${sort.column}:${sort.direction}`,
        onChange: (value) => {
          const [column, direction] = value.split(':')
          setSort({ column, direction } as IThesesSort)
        },
      }}
    />
  )
}

export default ThesesFilters
