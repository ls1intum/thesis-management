import { Paginator } from '@tumaet/ui-react'
import classes from './ui.module.css'

interface IListPaginatorProps {
  /** Tells screen readers which list the pages belong to. */
  label: string
  total: number
  /** Starts at 0. */
  page: number
  pageSize: number
  onPageChange: (page: number) => void
  /** For a list that says somewhere else how many entries it has, or that is always short. */
  hideSingleTotal?: boolean
}

/** Pages of a list. If everything fits on one page, it only says how many entries there are. */
export const ListPaginator = ({
  label,
  total,
  page,
  pageSize,
  onPageChange,
  hideSingleTotal,
}: IListPaginatorProps) =>
  total > pageSize ? (
    <Paginator
      aria-label={label}
      totalRecords={total}
      page={page}
      pageSize={pageSize}
      showRowsPerPage={false}
      onPageChange={onPageChange}
    />
  ) : (
    total > 0 &&
    !hideSingleTotal && (
      <p className={classes.total}>{total === 1 ? '1 entry' : `${total} entries`}</p>
    )
  )
