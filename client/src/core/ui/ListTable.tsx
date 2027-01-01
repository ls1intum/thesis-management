import type { MouseEvent, ReactNode } from 'react'
import { SortableColumnHeader, Table } from '@tumaet/ui-react'
import classes from './ListTable.module.css'

export interface IListColumn<Row> {
  /** Also the name to sort by. On a phone, the column `actions` is next to the first column, without a label. */
  key: string
  title: string
  /** For a column of buttons that need no heading. Screen readers still read the title. */
  titleHidden?: boolean
  render: (row: Row) => ReactNode
  sortable?: boolean
  /** For dates and numbers. */
  nowrap?: boolean
  /** Left out while the table is too narrow for all columns. Phones show it, because they have a line per column. */
  optional?: boolean
}

export interface IListSort {
  column: string
  direction: 'asc' | 'desc'
}

interface IListTableProps<Row> {
  label: string
  rows: Row[]
  rowKey: (row: Row) => string
  /** The first column says what a row is about. It contains the link or button that opens the row. */
  columns: Array<IListColumn<Row>>
  /** The rows still show the previous result. */
  busy?: boolean
  sort?: IListSort
  onSortChange?: (sort: IListSort) => void
  /** Aligns the cells of a row at their middle, for rows with one line of text next to a button. */
  centered?: boolean
  /** Does the same as the link or button in the first column, for clicks next to it. */
  onRowClick?: (row: Row) => void
}

const INTERACTIVE = 'a, button, input, select, textarea, label, [role="menu"], [role="dialog"]'

/** Table of a list. On a phone, every row becomes a block with the column titles next to the values. */
export const ListTable = <Row,>(props: IListTableProps<Row>) => {
  const { label, rows, rowKey, columns, busy, centered, sort, onSortChange, onRowClick } = props

  const openRow = (row: Row) => (event: MouseEvent<HTMLTableRowElement>) => {
    const target = event.target as Element
    // Dialogs and menus of the row pass their clicks on as well, although they are somewhere else in the page
    if (event.currentTarget.contains(target) && !target.closest(INTERACTIVE)) {
      onRowClick?.(row)
    }
  }

  return (
    <div className={classes.scroll}>
      <Table
        aria-label={label}
        aria-busy={busy}
        data-centered={centered ? true : undefined}
        className={classes.table}
        rowHover={Boolean(onRowClick)}
        sortField={sort?.column}
        sortOrder={sort?.direction === 'desc' ? -1 : 1}
        onSortChange={({ field, order }) =>
          onSortChange?.({ column: field, direction: order < 0 ? 'desc' : 'asc' })
        }
      >
        <thead>
          <tr>
            {columns.map(({ key, title, titleHidden, sortable, optional }) =>
              sortable ? (
                <SortableColumnHeader
                  key={key}
                  field={key}
                  data-optional={optional ? true : undefined}
                >
                  {title}
                </SortableColumnHeader>
              ) : (
                <th key={key} scope='col' data-optional={optional ? true : undefined}>
                  {titleHidden ? <span className={classes.hidden}>{title}</span> : title}
                </th>
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={rowKey(row)}
              data-clickable={onRowClick ? true : undefined}
              onClick={onRowClick && openRow(row)}
            >
              {columns.map(({ key, title, render, nowrap, optional }, index) => (
                <td
                  key={key}
                  data-label={index === 0 || key === 'actions' ? undefined : title}
                  data-actions={key === 'actions' ? true : undefined}
                  data-nowrap={nowrap ? true : undefined}
                  data-optional={optional ? true : undefined}
                >
                  {render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </Table>
    </div>
  )
}

/** Class of the link or button in the first column of a `ListTable`. */
export const rowTitle = classes.title
