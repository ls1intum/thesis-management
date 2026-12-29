import { useMemo, useState } from 'react'
import { ShieldCheckIcon } from '@phosphor-icons/react'
import { EmptyState, SearchField, Tag } from '@tumaet/ui-react'
import classes from '@/core/admin/pages/DependencyOverviewPage/DependencyOverviewPage.module.css'
import type { IDependency, SourceFilter } from '@/core/admin/pages/DependencyOverviewPage/helpers'
import {
  compareDependencies,
  highestSeverity,
  SEVERITY_TAG,
} from '@/core/admin/pages/DependencyOverviewPage/helpers'
import type { IVulnerability } from '@/core/admin/requests/responses/dependencyOverview'
import { CheckboxField } from '@/core/ui/CheckboxField'
import { ListPaginator } from '@/core/ui/ListPaginator'
import type { IListSort } from '@/core/ui/ListTable'
import { ListTable } from '@/core/ui/ListTable'
import { Section } from '@/core/ui/Section'
import { Segments } from '@/core/ui/Segments'
import { pluralize } from '@/core/utils/format'

const PAGE_SIZE = 50
const MAX_LINKS = 3

const matches = (row: IDependency, text: string) =>
  [row.name, row.group, row.version, row.type, row.licenses.join(' '), row.description]
    .join(' ')
    .toLowerCase()
    .includes(text)

interface IDependencyListProps {
  dependencies: IDependency[]
  /** Whether it is known which dependencies are vulnerable. */
  checked: boolean
}

export const DependencyList = ({ dependencies, checked }: IDependencyListProps) => {
  const [search, setSearch] = useState('')
  const [source, setSource] = useState<SourceFilter>('all')
  const [onlyVulnerable, setOnlyVulnerable] = useState(false)
  const [sort, setSort] = useState<IListSort>({ column: 'name', direction: 'asc' })
  const [page, setPage] = useState(0)

  const rows = useMemo(() => {
    const text = search.trim().toLowerCase()
    const direction = sort.direction === 'asc' ? 1 : -1
    return dependencies
      .filter(
        (row) =>
          (source === 'all' || row.source === source) &&
          (!onlyVulnerable || row.vulnerabilities.length > 0) &&
          (!text || matches(row, text)),
      )
      .sort((a, b) => compareDependencies(a, b, sort.column) * direction)
  }, [dependencies, search, source, onlyVulnerable, sort])

  /** Another list starts with its first page. */
  const fromStart =
    <Value,>(change: (value: Value) => void) =>
    (value: Value) => {
      change(value)
      setPage(0)
    }

  // Refreshing the vulnerabilities can make the list shorter
  const shownPage = Math.min(page, Math.max(Math.ceil(rows.length / PAGE_SIZE) - 1, 0))
  const count = (part: SourceFilter) =>
    part === 'all'
      ? dependencies.length
      : dependencies.filter((dependency) => dependency.source === part).length

  return (
    <Section title='Components' flush>
      <div className={classes.filters}>
        <SearchField
          placeholder='Search components'
          className={classes.search}
          value={search}
          onValueChange={fromStart(setSearch)}
        />
        <div className={classes.choices}>
          <Segments<SourceFilter>
            label='Source'
            options={[
              { value: 'all', label: `All (${count('all')})` },
              { value: 'server', label: `Server (${count('server')})` },
              { value: 'client', label: `Client (${count('client')})` },
            ]}
            value={source}
            onChange={fromStart(setSource)}
          />
          <CheckboxField
            label='Only vulnerable'
            checked={onlyVulnerable}
            disabled={
              !onlyVulnerable && !dependencies.some((row) => row.vulnerabilities.length > 0)
            }
            onChange={fromStart(setOnlyVulnerable)}
          />
        </div>
        <p role='status' className={classes.count}>
          Showing {rows.length} of {dependencies.length} components
        </p>
      </div>
      {rows.length === 0 ? (
        <EmptyState
          className={classes.empty}
          variant='plain'
          headingLevel={3}
          title='No components found'
          description='Change the search or the filters.'
        />
      ) : (
        <ListTable
          label='Components'
          rows={rows.slice(shownPage * PAGE_SIZE, (shownPage + 1) * PAGE_SIZE)}
          rowKey={(row) => `${row.source}:${row.componentKey}`}
          sort={sort}
          onSortChange={fromStart(setSort)}
          columns={[
            {
              key: 'name',
              title: 'Name',
              sortable: true,
              render: (row) => (
                <>
                  <div className={classes.name}>{row.name}</div>
                  {row.description && <div className={classes.description}>{row.description}</div>}
                </>
              ),
            },
            {
              key: 'group',
              title: 'Group',
              sortable: true,
              render: (row) => <span className={classes.group}>{row.group || '–'}</span>,
            },
            {
              key: 'version',
              title: 'Version',
              sortable: true,
              render: (row) => row.version || '–',
            },
            {
              key: 'vulnerabilities',
              title: 'Security',
              sortable: true,
              render: (row) =>
                checked ? (
                  <Security vulnerabilities={row.vulnerabilities} />
                ) : (
                  <span className={classes.muted}>Not checked yet</span>
                ),
            },
            {
              key: 'licenses',
              title: 'Licenses',
              render: (row) =>
                row.licenses.length === 0 ? (
                  '–'
                ) : (
                  <span className={classes.tags}>
                    {row.licenses.map((license) => (
                      <Tag key={license} size='sm'>
                        {license}
                      </Tag>
                    ))}
                  </span>
                ),
            },
            {
              key: 'source',
              title: 'Source',
              render: (row) => (row.source === 'server' ? 'Server' : 'Client'),
            },
          ]}
        />
      )}
      <ListPaginator
        hideSingleTotal
        label='Pages of the components'
        total={rows.length}
        page={shownPage}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
      />
    </Section>
  )
}

const Security = ({ vulnerabilities }: { vulnerabilities: IVulnerability[] }) => {
  const severity = highestSeverity(vulnerabilities)

  if (!severity) {
    return (
      <span className={classes.safe}>
        <ShieldCheckIcon aria-hidden size={16} />
        None
      </span>
    )
  }

  const count = vulnerabilities.length
  return (
    <div className={classes.security}>
      <span className={classes.tags}>
        <Tag size='sm' severity={SEVERITY_TAG[severity]}>
          {severity.charAt(0) + severity.slice(1).toLowerCase()}
        </Tag>
        <span className={classes.muted}>
          {count} {pluralize('issue', count)}
        </span>
      </span>
      <span className={classes.tags}>
        {vulnerabilities.slice(0, MAX_LINKS).map(({ id }) => (
          <a
            key={id}
            href={`https://osv.dev/vulnerability/${id}`}
            target='_blank'
            rel='noopener noreferrer'
          >
            {id}
          </a>
        ))}
        {count > MAX_LINKS && <span className={classes.muted}>+{count - MAX_LINKS} more</span>}
      </span>
    </div>
  )
}
