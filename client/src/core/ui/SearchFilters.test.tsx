import { useState } from 'react'
import { expect, test } from 'vitest'
import { render, screen, userEvent, within } from '@/../test/render'
import { SearchFilters } from './SearchFilters'

const options = (count: number) =>
  Array.from({ length: count }, (_, index) => ({ value: `${index}`, label: `Group ${index}` }))

const Search = ({ count }: { count: number }) => {
  const [value, setValue] = useState<string[]>([])
  return (
    <SearchFilters
      search={{ label: 'Search topics', value: '', onChange: () => undefined }}
      filters={[{ label: 'Research group', options: options(count), value, onChange: setValue }]}
    />
  )
}

const open = async (count: number) => {
  render(<Search count={count} />)
  await userEvent.click(screen.getByRole('button', { name: 'Filter' }))
  return screen.findByRole('group', { name: 'Research group' })
}
test('finds an option of a long list with the keyboard', async () => {
  const group = await open(40)
  const field = within(group).getByRole('searchbox', { name: 'Find research group' })
  expect(within(group).getAllByRole('checkbox')).toHaveLength(40)

  await userEvent.type(field, ' group 17')
  expect(within(group).getAllByRole('checkbox')).toHaveLength(1)
  await userEvent.tab()
  expect(within(group).getByRole('button', { name: 'Clear search' })).toHaveFocus()
  await userEvent.tab()
  expect(within(group).getByRole('checkbox', { name: 'Group 17' })).toHaveFocus()
  await userEvent.keyboard(' ')
  expect(within(group).getByRole('checkbox', { name: 'Group 17' })).toBeChecked()

  // A choice stays visible although the text hides it
  await userEvent.clear(field)
  await userEvent.type(field, 'Chair')
  expect(within(group).queryAllByRole('checkbox')).toHaveLength(0)
  expect(within(group).getByRole('status')).toHaveTextContent('Nothing found')
  expect(screen.getByText('Group 17')).toBeVisible()
})

test('starts with all options again', async () => {
  const group = await open(40)
  await userEvent.type(within(group).getByRole('searchbox'), 'Group 1')
  expect(within(group).getAllByRole('checkbox')).toHaveLength(11)

  await userEvent.click(screen.getByRole('button', { name: 'Filter' }))
  await userEvent.click(screen.getByRole('button', { name: 'Filter' }))
  expect(await screen.findAllByRole('checkbox')).toHaveLength(40)
})

test('has no field above a few options', async () => {
  const group = await open(10)
  expect(within(group).queryByRole('searchbox')).not.toBeInTheDocument()
  expect(within(group).getAllByRole('checkbox')).toHaveLength(10)
})
