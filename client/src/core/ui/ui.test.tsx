import { describe, expect, it } from 'vitest'
import { renderWithProviders, screen, within } from '@/../test/render'
import type { IMinimalUser } from '@/core/user/requests/responses/user'
import { PageHeader } from './PageHeader'
import { PersonList } from './PersonList'
import { Row } from './Row'
import { Section } from './Section'
import { Stack } from './Stack'

const person = (userId: string, firstName: string | null, lastName: string | null) =>
  ({ userId, firstName, lastName, avatar: null }) satisfies IMinimalUser

const ada = person('1', 'Ada', 'Lovelace')
const grace = person('2', 'Grace', 'Hopper')

describe('PageHeader', () => {
  it('renders one level-1 heading and its actions', () => {
    renderWithProviders(
      <PageHeader title='Manage topics' actions={<button type='button'>Create topic</button>} />,
    )
    expect(screen.getByRole('heading', { level: 1, name: 'Manage topics' })).toBeVisible()
    expect(screen.getByRole('button', { name: 'Create topic' })).toBeVisible()
  })

  it('shows details below the title without adding them to the heading', () => {
    renderWithProviders(<PageHeader title='Manage topics' meta='12 open topics' />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveAccessibleName('Manage topics')
    expect(screen.getByText('12 open topics')).toBeVisible()
  })
})

describe('Section', () => {
  it('is a region named by its level-2 heading', () => {
    renderWithProviders(
      <Section title='Files' actions={<button type='button'>Upload</button>}>
        No files yet
      </Section>,
    )
    const region = screen.getByRole('region', { name: 'Files' })
    expect(within(region).getByRole('heading', { level: 2, name: 'Files' })).toBeVisible()
    expect(within(region).getByRole('button', { name: 'Upload' })).toBeVisible()
    expect(within(region).getByText('No files yet')).toBeVisible()
  })

  it('can hold content that reaches its border, such as a table', () => {
    renderWithProviders(<Section flush>Table</Section>)
    expect(screen.getByText('Table')).toHaveAttribute('data-flush')
  })

  it('has neither a heading nor a region without a title', () => {
    renderWithProviders(<Section>Content</Section>)
    expect(screen.queryByRole('region')).toBeNull()
    expect(screen.queryByRole('heading')).toBeNull()
    expect(screen.getByText('Content')).toBeVisible()
  })
})

describe('PersonList', () => {
  it('lists every person by name', () => {
    renderWithProviders(<PersonList users={[ada, grace]} />)
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      expect.stringContaining('Ada Lovelace'),
      expect.stringContaining('Grace Hopper'),
    ])
  })

  it('renders no empty list', () => {
    renderWithProviders(<PersonList users={[]} />)
    expect(screen.queryByRole('list')).toBeNull()
  })

  it('names a person without a name', () => {
    renderWithProviders(<PersonList users={[person('3', null, null)]} />)
    expect(screen.getByRole('listitem')).toHaveTextContent('Unknown person')
  })
})

describe('Stack and Row', () => {
  it('pass the gap, the alignment and a class on', () => {
    renderWithProviders(
      <Stack gap='lg' className='outer'>
        <Row wrap align='start'>
          Content
        </Row>
      </Stack>,
    )
    const row = screen.getByText('Content')
    expect(row).toHaveAttribute('data-gap', 'sm')
    expect(row).toHaveAttribute('data-wrap')
    expect(row).toHaveAttribute('data-align', 'start')
    expect(row.parentElement).toHaveAttribute('data-gap', 'lg')
    expect(row.parentElement).toHaveClass('outer')
  })
})
