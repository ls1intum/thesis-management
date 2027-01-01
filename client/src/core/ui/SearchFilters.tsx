import type { CSSProperties, ReactNode } from 'react'
import { SearchField } from '@tumaet/ui-react'
import type { IFilter, ISort } from './FilterSelect'
import { FilterSelect, SortSelect } from './FilterSelect'
import classes from './SearchFilters.module.css'

/** Between two filters, in rem. */
const GAP = 0.625

interface ISearchFiltersProps {
  search: { label: string; value: string; onChange: (text: string) => void }
  filters: readonly IFilter[]
  /** For lists without columns to sort by. */
  sort?: ISort
  /** On phones, everything shares as few lines as possible. For at most two short filters. */
  compact?: boolean
  /** Shown below, such as the choice between two lists. */
  children?: ReactNode
}

/** Search field of a list with its filters next to it. Each shows what is chosen and keeps its size, so nothing moves. */
export const SearchFilters = ({
  search,
  filters,
  sort,
  compact,
  children,
}: ISearchFiltersProps) => {
  const widths = [
    ...filters.map(({ searchable }) => (searchable ? 17 : 12.5)),
    ...(sort ? [12.5] : []),
  ]
  const width = widths.reduce((sum, next) => sum + next + GAP, -GAP)

  return (
    <div className={classes.search} data-compact={compact ? true : undefined}>
      <div className={classes.bar}>
        <SearchField
          value={search.value}
          onValueChange={search.onChange}
          placeholder={search.label}
          className={classes.field}
        />
        <div
          className={classes.filters}
          style={{ '--filters-width': `${width}rem` } as CSSProperties}
        >
          {filters.map((filter) => (
            <FilterSelect key={filter.label} {...filter} />
          ))}
          {sort && <SortSelect {...sort} />}
        </div>
      </div>
      {children}
    </div>
  )
}
