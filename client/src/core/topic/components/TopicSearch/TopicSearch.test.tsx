import { Link, MemoryRouter, useLocation } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import { render, screen, userEvent, waitFor } from '@/../test/render'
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

const typeFilter = () => screen.getByRole('combobox', { name: 'Thesis type' })
const groupFilter = () => screen.getByRole('combobox', { name: 'Research group' })
const option = (name: string) => screen.findByRole('option', { name })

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
  expect(typeFilter()).toHaveTextContent('Thesis type: All')
  // The text that was there before must not come back with the delay of the search
  await new Promise((resolve) => setTimeout(resolve, 400))
  expect(address()).toBe('')
})

test('filters by thesis type and research group and shows what is filtered', async () => {
  open('/')
  await userEvent.click(typeFilter())
  await userEvent.click(await option('Master Thesis'))
  await userEvent.keyboard('{Escape}')
  await userEvent.click(groupFilter())
  await userEvent.click(await option('Data Science'))
  await userEvent.keyboard('{Escape}')
  expect(address()).toBe('?types=MASTER&groups=g2')
  expect(typeFilter()).toHaveTextContent('Thesis type: Master Thesis')
  expect(groupFilter()).toHaveTextContent('Research group: Data Science')

  await userEvent.click(typeFilter())
  await userEvent.click(await option('All'))
  expect(address()).toBe('?groups=g2')
})

test('chooses filters at once, although the address follows a little later', async () => {
  open('/')
  await userEvent.click(typeFilter())
  const master = await option('Master Thesis')
  const bachelor = await option('Bachelor Thesis')

  // Clicks like in a browser: nothing waits until React is done
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', false)
  master.click()
  await waitFor(() => expect(master).toHaveAttribute('aria-selected', 'true'))
  bachelor.click()
  await waitFor(() => expect(address()).toBe('?types=MASTER,BACHELOR'))
})

test('keeps a text that is still being typed when a filter is chosen', async () => {
  open('/?types=BACHELOR')
  await userEvent.type(field(), 'code')
  await userEvent.click(typeFilter())
  await userEvent.click(await option('All'))

  expect(field()).toHaveValue('code')
  await waitFor(() => expect(address()).toBe('?search=code'))
})

test('lets you remove a research group that no longer exists', async () => {
  open('/?groups=gone')
  await userEvent.click(groupFilter())
  await userEvent.click(await option('Unknown research group'))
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
