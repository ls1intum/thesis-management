import { useState } from 'react'
import { expect, test } from 'vitest'
import { render, screen, userEvent } from '@/../test/render'
import { SearchFilters } from './SearchFilters'

const options = (count: number) =>
  Array.from({ length: count }, (_, index) => ({ value: `${index}`, label: `Group ${index}` }))

interface ISearchProps {
  searchable?: boolean
  withExtra?: boolean
  chosen?: string[]
}

const Search = ({ searchable, withExtra, chosen = [] }: ISearchProps) => {
  const [value, setValue] = useState(chosen)
  const [checked, setChecked] = useState(true)

  return (
    <SearchFilters
      search={{ label: 'Search topics', value: '', onChange: () => undefined }}
      filters={[
        {
          label: 'Research group',
          options: options(40),
          value,
          onChange: setValue,
          searchable,
          unknownLabel: 'Unknown research group',
          extra: withExtra
            ? {
                label: 'Without a group',
                hint: 'Topics of nobody',
                short: 'without',
                allOthers: 'All groups',
                checked,
                onChange: setChecked,
              }
            : undefined,
        },
      ]}
    />
  )
}

const filter = () => screen.getByRole('combobox', { name: 'Research group' })
const names = () => screen.getAllByRole('option').map((option) => option.textContent)
const choose = async (name: string) => userEvent.click(await screen.findByRole('option', { name }))

test('shows what is chosen, and "All" removes it', async () => {
  render(<Search />)
  expect(filter()).toHaveTextContent('Research group: All')

  await userEvent.click(filter())
  await choose('Group 17')
  expect(filter()).toHaveTextContent('Research group: Group 17')
  await choose('Group 3')
  expect(filter()).toHaveTextContent('Research group: 2 chosen')

  await choose('All')
  expect(filter()).toHaveTextContent('Research group: All')
  expect(screen.getByRole('option', { name: 'Group 17' })).toHaveAttribute('aria-selected', 'false')
})

test('finds options of a long list with the keyboard, and keeps the text for the next one', async () => {
  render(<Search searchable />)
  await userEvent.click(filter())
  const field = await screen.findByRole('combobox', { name: 'Find research group' })
  expect(names()).toHaveLength(41)

  await userEvent.type(field, 'group 1')
  expect(names()).toHaveLength(11)
  await userEvent.keyboard('{ArrowDown}{Enter}{ArrowDown}{Enter}')
  expect(filter()).toHaveTextContent('Research group: 2 chosen')
  expect(field).toHaveValue('group 1')

  await userEvent.clear(field)
  await userEvent.type(field, 'Chair')
  expect(screen.queryAllByRole('option')).toHaveLength(0)
  expect(screen.getByText('Nothing found')).toBeVisible()
})

test('has the chosen options at the top of a long list, but moves none while somebody chooses', async () => {
  render(<Search searchable chosen={['30']} />)
  await userEvent.click(filter())
  await screen.findByRole('combobox', { name: 'Find research group' })
  expect(names().slice(0, 3)).toEqual(['All', 'Group 30', 'Group 0'])

  await choose('Group 20')
  expect(names().slice(0, 3)).toEqual(['All', 'Group 30', 'Group 0'])

  await userEvent.keyboard('{Escape}')
  await userEvent.click(filter())
  await screen.findByRole('combobox', { name: 'Find research group' })
  expect(names().slice(0, 4)).toEqual(['All', 'Group 20', 'Group 30', 'Group 0'])
})

test('has an option that does not depend on the others', async () => {
  render(<Search searchable withExtra chosen={['3']} />)
  expect(filter()).toHaveTextContent('Research group: Group 3 + without')

  await userEvent.click(filter())
  await choose('All groups')
  expect(filter()).toHaveTextContent('Research group: All')
  await userEvent.click(screen.getByRole('option', { name: /^Without a group/ }))
  expect(filter()).toHaveTextContent('Research group: All groups')
  await choose('Group 5')
  expect(filter()).toHaveTextContent('Research group: Group 5')
})

test('names a choice that is not an option any more', async () => {
  render(<Search searchable chosen={['gone']} />)
  expect(filter()).toHaveTextContent('Research group: Unknown research group')

  await userEvent.click(filter())
  await choose('Unknown research group')
  expect(filter()).toHaveTextContent('Research group: All')
})
