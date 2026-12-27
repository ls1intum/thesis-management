import { Link, MemoryRouter, useLocation } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import { render, screen, userEvent, waitFor, within } from '@/../test/render'
import type { ILightResearchGroup } from '@/core/group/requests/responses/researchGroup'
import { useTopicSearch } from '@/core/topic/hooks/useTopicSearch'
import { TopicSearch } from './TopicSearch'

afterEach(() => {
  vi.unstubAllGlobals()
})

const group = (id: string, name: string): ILightResearchGroup => ({
  id,
  name,
  abbreviation: name.slice(0, 3).toLowerCase(),
  head: { userId: '1', firstName: 'Ada', lastName: 'Lovelace', avatar: null },
})

const groups = [group('g1', 'Applied Software Engineering'), group('g2', 'Data Science')]

const Page = ({ researchGroups }: { researchGroups?: ILightResearchGroup[] }) => {
  const search = useTopicSearch()
  const { search: address } = useLocation()

  return (
    <>
      <TopicSearch search={search} researchGroups={researchGroups} />
      <Link to='/'>Home</Link>
      <output aria-label='Address'>{address}</output>
      <output aria-label='Searched for'>{search.filters.search}</output>
      <output aria-label='View'>{search.view}</output>
    </>
  )
}

const open = (address: string, researchGroups: ILightResearchGroup[] | undefined = groups) =>
  render(
    <MemoryRouter initialEntries={[address]}>
      <Page researchGroups={researchGroups} />
    </MemoryRouter>,
  )

const address = () => decodeURIComponent(screen.getByLabelText('Address').textContent)
const field = () => screen.getByRole('searchbox', { name: 'Search topics' })

const openFilter = async () => {
  await userEvent.click(screen.getByRole('button', { name: /^Filter/ }))
  return screen.findByRole('dialog', { name: 'Filter' })
}

test('searches for what was typed and keeps it in the address', async () => {
  open('/')
  await userEvent.type(field(), 'code')

  expect(address()).toBe('')
  await waitFor(() => expect(address()).toBe('?search=code'))
  expect(screen.getByLabelText('Searched for')).toHaveTextContent('code')
})

test('starts with the search of the address', () => {
  open('/?search=code')
  expect(field()).toHaveValue('code')
  expect(screen.getByLabelText('Searched for')).toHaveTextContent('code')
})

test('is empty again when the address has no search anymore', async () => {
  open('/?search=code&types=MASTER')
  await userEvent.click(screen.getByRole('link', { name: 'Home' }))

  expect(field()).toHaveValue('')
  expect(screen.queryByRole('button', { name: 'Remove Master Thesis' })).not.toBeInTheDocument()
  // The text that was there before must not come back with the delay of the search
  await new Promise((resolve) => setTimeout(resolve, 400))
  expect(address()).toBe('')
})

test('filters by thesis type and research group and shows what is filtered', async () => {
  open('/')
  const filter = await openFilter()
  await userEvent.click(
    within(within(filter).getByRole('group', { name: 'Thesis type' })).getByRole('checkbox', {
      name: 'Master Thesis',
    }),
  )
  await userEvent.click(
    within(within(filter).getByRole('group', { name: 'Research group' })).getByRole('checkbox', {
      name: 'Data Science',
    }),
  )
  expect(address()).toBe('?types=MASTER&groups=g2')

  await userEvent.keyboard('{Escape}')
  expect(screen.getByRole('button', { name: 'Filter, 2 active' })).toBeVisible()
  await userEvent.click(screen.getByRole('button', { name: 'Remove Master Thesis' }))
  expect(address()).toBe('?groups=g2')
  await userEvent.click(screen.getByRole('button', { name: 'Remove Data Science' }))
  expect(address()).toBe('')
  expect(screen.getByRole('button', { name: 'Filter' })).toBeVisible()
})

test('ticks filters at once, although the address follows a little later', async () => {
  open('/')
  const filter = await openFilter()
  const master = within(filter).getByRole<HTMLInputElement>('checkbox', { name: 'Master Thesis' })
  const bachelor = within(filter).getByRole<HTMLInputElement>('checkbox', {
    name: 'Bachelor Thesis',
  })

  // Clicks like in a browser: nothing waits until React is done
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', false)
  master.click()
  expect(master.checked).toBe(true)
  bachelor.click()
  expect(bachelor.checked).toBe(true)
  await waitFor(() => expect(address()).toBe('?types=MASTER,BACHELOR'))
})

test('keeps a text that is still being typed when a filter is chosen', async () => {
  open('/')
  const filter = await openFilter()
  await userEvent.click(within(filter).getByRole('checkbox', { name: 'Bachelor Thesis' }))
  await userEvent.keyboard('{Escape}')
  await userEvent.type(field(), 'code')
  await userEvent.click(screen.getByRole('button', { name: 'Remove Bachelor Thesis' }))

  expect(field()).toHaveValue('code')
  await waitFor(() => expect(address()).toBe('?search=code'))
})

test('lets you remove a research group that no longer exists', async () => {
  open('/?groups=gone')
  await userEvent.click(screen.getByRole('button', { name: 'Remove Unknown research group' }))
  expect(address()).toBe('')
})

test('does not call research groups unknown while they are loading', () => {
  render(
    <MemoryRouter initialEntries={['/?groups=g1']}>
      <Page />
    </MemoryRouter>,
  )
  expect(screen.queryByText('Unknown research group')).not.toBeInTheDocument()
})

test.each([
  ['/', 'OPEN'],
  ['/?view=published', 'PUBLISHED'],
  ['/?view=Published%20Topics', 'PUBLISHED'],
  ['/?view=Open%20Topics', 'OPEN'],
])('%s shows the view %s', (path, view) => {
  open(path)
  expect(screen.getByLabelText('View')).toHaveTextContent(view)
})
