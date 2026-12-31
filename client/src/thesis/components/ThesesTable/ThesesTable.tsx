import { useEffect, useRef, useState } from 'react'
import { Button, EmptyState } from '@tumaet/ui-react'
import { Link, useNavigate } from 'react-router'
import ResearchGroupLink from '@/core/group/components/ResearchGroupLink/ResearchGroupLink'
import { ListPaginator } from '@/core/ui/ListPaginator'
import type { IListColumn } from '@/core/ui/ListTable'
import { ListTable, rowTitle } from '@/core/ui/ListTable'
import { Loading } from '@/core/ui/Loading'
import { PersonList } from '@/core/ui/PersonList'
import { formatDate, formatThesisType } from '@/core/utils/format'
import { ThesisDeadline } from '@/thesis/components/ThesisDeadline/ThesisDeadline'
import { ThesisStateTag } from '@/thesis/components/ThesisStateTag/ThesisStateTag'
import type { IThesesSort } from '@/thesis/providers/ThesesProvider/context'
import { useThesesContext } from '@/thesis/providers/ThesesProvider/hooks'
import type { IThesisOverview } from '@/thesis/requests/responses/thesis'
import classes from './ThesesTable.module.css'

type ThesisColumn =
  | 'title'
  | 'students'
  | 'supervisors'
  | 'examiners'
  | 'researchGroup'
  | 'state'
  | 'start'
  | 'deadline'

interface IThesesTableProps {
  /** The first one has to be the title, which opens the thesis. */
  columns: ThesisColumn[]
  extraColumns?: Array<IListColumn<IThesisOverview>>
  /** Shows only that many theses until the user asks for all of them. */
  shortLength?: number
}

const pathOf = (thesis: IThesisOverview) => `/theses/${thesis.thesisId}`

const COLUMNS: Record<ThesisColumn, IListColumn<IThesisOverview>> = {
  title: {
    key: 'title',
    title: 'Thesis',
    render: (thesis) => (
      <div className={classes.thesis}>
        <Link to={pathOf(thesis)} className={rowTitle}>
          {thesis.title}
        </Link>
        <div className={classes.type}>{formatThesisType(thesis.type)}</div>
      </div>
    ),
  },
  students: {
    key: 'students',
    title: 'Student',
    render: (thesis) => <PersonList users={thesis.students ?? []} />,
  },
  supervisors: {
    key: 'supervisors',
    title: 'Supervisor',
    render: (thesis) => <PersonList users={thesis.supervisors ?? []} />,
  },
  examiners: {
    key: 'examiners',
    title: 'Examiner',
    render: (thesis) => <PersonList users={thesis.examiners ?? []} />,
  },
  researchGroup: {
    key: 'researchGroup',
    title: 'Research group',
    render: (thesis) => <ResearchGroupLink group={thesis.researchGroup} />,
  },
  state: {
    key: 'state',
    title: 'State',
    render: (thesis) => <ThesisStateTag state={thesis.state} />,
  },
  start: {
    key: 'startDate',
    title: 'Start',
    sortable: true,
    nowrap: true,
    optional: true,
    render: (thesis) => formatDate(thesis.startDate),
  },
  deadline: {
    key: 'endDate',
    title: 'Deadline',
    sortable: true,
    render: (thesis) => <ThesisDeadline thesis={thesis} />,
  },
}

/** Theses of the surrounding `ThesesProvider`. */
const ThesesTable = (props: IThesesTableProps) => {
  const { columns, extraColumns = [], shortLength } = props

  const navigate = useNavigate()
  const { theses, isLoading, sort, setSort, page, setPage, limit } = useThesesContext()
  const [showsAll, setShowsAll] = useState(shortLength === undefined)
  const list = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (showsAll && shortLength !== undefined) {
      list.current?.querySelectorAll('tbody tr')[shortLength]?.querySelector('a')?.focus()
    }
  }, [showsAll, shortLength])

  if (!theses) {
    return <Loading>Loading theses</Loading>
  }

  const content = theses.content ?? []

  if (content.length === 0) {
    return <EmptyState variant='plain' title='No theses to show' />
  }

  const isShortened = !showsAll && shortLength !== undefined && content.length > shortLength

  return (
    <div ref={list}>
      <ListTable
        label='Theses'
        rows={isShortened ? content.slice(0, shortLength) : content}
        rowKey={({ thesisId }) => thesisId}
        columns={[...columns.map((column) => COLUMNS[column]), ...extraColumns]}
        busy={isLoading}
        sort={sort}
        onSortChange={(next) => setSort(next as IThesesSort)}
        onRowClick={(thesis) => void navigate(pathOf(thesis))}
      />
      {isShortened ? (
        <div className={classes.more}>
          <Button variant='text' size='small' onClick={() => setShowsAll(true)}>
            Show all {content.length} theses
          </Button>
        </div>
      ) : (
        <ListPaginator
          label='Pages of the theses'
          total={theses.totalElements}
          page={page}
          pageSize={limit}
          onPageChange={setPage}
        />
      )}
    </div>
  )
}

export default ThesesTable
