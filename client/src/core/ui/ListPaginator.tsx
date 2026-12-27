import { Paginator } from '@tumaet/ui-react'

interface IListPaginatorProps {
  /** Tells screen readers which list the pages belong to. */
  label: string
  total: number
  /** Starts at 0. */
  page: number
  pageSize: number
  onPageChange: (page: number) => void
}

/** Pages of a list. There is nothing to see if everything fits on one page. */
export const ListPaginator = ({
  label,
  total,
  page,
  pageSize,
  onPageChange,
}: IListPaginatorProps) =>
  total > pageSize && (
    <Paginator
      aria-label={label}
      totalRecords={total}
      page={page}
      pageSize={pageSize}
      showRowsPerPage={false}
      onPageChange={onPageChange}
    />
  )
