import { describe, expect, test, vi } from 'vitest'
import { render, screen, userEvent, within } from '@/../test/render'
import { ListPaginator } from './ListPaginator'
import type { IListColumn } from './ListTable'
import { ListTable } from './ListTable'
import { Loading } from './Loading'

test('Loading tells screen readers what is loading', () => {
  render(<Loading>Loading topics</Loading>)
  expect(screen.getByRole('status')).toHaveTextContent('Loading topics')
})

test('ListPaginator has buttons only for more than one page, but always says how many entries there are', async () => {
  const onPageChange = vi.fn()
  const props = { label: 'Pages of the topics', page: 0, pageSize: 10, onPageChange }
  const { rerender, container } = render(<ListPaginator {...props} total={0} />)
  expect(container).toBeEmptyDOMElement()

  rerender(<ListPaginator {...props} total={1} />)
  expect(screen.getByText('1 entry')).toBeVisible()

  rerender(<ListPaginator {...props} total={10} />)
  expect(screen.getByText('10 entries')).toBeVisible()
  expect(screen.queryByRole('button')).not.toBeInTheDocument()

  rerender(<ListPaginator {...props} total={10} hideSingleTotal />)
  expect(container).toBeEmptyDOMElement()

  rerender(<ListPaginator {...props} total={11} />)
  expect(screen.getByLabelText('Pages of the topics')).toBeVisible()
  await userEvent.click(screen.getByRole('button', { name: /next/i }))
  expect(onPageChange).toHaveBeenCalledWith(1)
})

describe('ListTable', () => {
  interface IRow {
    id: string
    name: string
    year: number
  }

  const rows: IRow[] = [
    { id: '1', name: 'Ada', year: 1815 },
    { id: '2', name: 'Grace', year: 1906 },
  ]
  const onEdit = vi.fn()
  const columns: Array<IListColumn<IRow>> = [
    { key: 'name', title: 'Name', render: ({ id, name }) => <a href={`#${id}`}>{name}</a> },
    { key: 'year', title: 'Born', sortable: true, render: ({ year }) => year },
    {
      key: 'actions',
      title: 'Actions',
      render: () => (
        <button type='button' onClick={onEdit}>
          Edit
        </button>
      ),
    },
  ]
  const props = { label: 'People', rows, columns, rowKey: ({ id }: IRow) => id }

  test('names its columns, also next to the values on a phone', () => {
    render(<ListTable {...props} />)
    const table = screen.getByRole('table', { name: 'People' })
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((x) => x.textContent),
    ).toEqual(['Name', 'Born', 'Actions'])
    const [name, year, actions] = within(screen.getByRole('row', { name: /Ada/ })).getAllByRole(
      'cell',
    )
    // The first column says what the row is about, and buttons explain themselves
    expect(name).not.toHaveAttribute('data-label')
    expect(year).toHaveAttribute('data-label', 'Born')
    expect(actions).not.toHaveAttribute('data-label')
  })

  test('opens a row, but not when something inside of it is clicked', async () => {
    const onRowClick = vi.fn()
    render(<ListTable {...props} onRowClick={onRowClick} />)

    await userEvent.click(screen.getByText('1906'))
    expect(onRowClick).toHaveBeenCalledExactlyOnceWith(rows[1])

    await userEvent.click(screen.getAllByRole('button', { name: 'Edit' })[0])
    await userEvent.click(screen.getByRole('link', { name: 'Ada' }))
    expect(onEdit).toHaveBeenCalledTimes(1)
    expect(onRowClick).toHaveBeenCalledTimes(1)
  })

  test('sorts by a column and then the other way around', async () => {
    const onSortChange = vi.fn()
    const { rerender } = render(
      <ListTable
        {...props}
        sort={{ column: 'name', direction: 'asc' }}
        onSortChange={onSortChange}
      />,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Born' }))
    expect(onSortChange).toHaveBeenLastCalledWith({ column: 'year', direction: 'asc' })

    rerender(
      <ListTable
        {...props}
        sort={{ column: 'year', direction: 'asc' }}
        onSortChange={onSortChange}
      />,
    )
    expect(screen.getByRole('columnheader', { name: 'Born' })).toHaveAttribute(
      'aria-sort',
      'ascending',
    )
    await userEvent.click(screen.getByRole('button', { name: 'Born' }))
    expect(onSortChange).toHaveBeenLastCalledWith({ column: 'year', direction: 'desc' })
  })
})
