import { useState } from 'react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { render, screen, userEvent, waitFor, within } from '@/../test/render'
import type { ILightUser } from '@/core/user/requests/responses/user'
import { StudentsField } from './StudentsField'
import { UsersField } from './UsersField'

const doRequest = vi.hoisted(() => vi.fn())
const showSimpleError = vi.hoisted(() => vi.fn())
vi.mock('@/core/requests/request', () => ({ doRequest }))
vi.mock('@/core/utils/notification', () => ({ showSimpleError }))

const user = (name: string) =>
  ({ userId: `id-${name}`, firstName: name, lastName: 'Test', universityId: name }) as ILightUser

const ada = user('ada')
const ben = user('ben')
const cleo = user('cleo')

const respond = (users: ILightUser[]) =>
  doRequest.mockImplementation((url: string, options: { params: Record<string, string> }) => {
    const text = options.params.searchQuery
    return Promise.resolve(
      url === '/v2/users'
        ? { ok: true, data: { content: users.filter((u) => u.firstName?.includes(text)) } }
        : { ok: false, status: 500 },
    )
  })

beforeEach(() => {
  vi.clearAllMocks()
  respond([ada, ben])
})

const onChange = vi.fn()

const Users = (props: {
  initial?: string[]
  known?: ILightUser[]
  single?: boolean
  disabled?: boolean
}) => {
  const [value, setValue] = useState(props.initial ?? [])
  return (
    <UsersField
      label='Supervisors'
      groups={['advisor', 'supervisor']}
      knownUsers={props.known}
      single={props.single}
      disabled={props.disabled}
      value={value}
      onChange={(next) => {
        onChange(next)
        setValue(next)
      }}
    />
  )
}

const input = () => screen.getByRole('combobox', { name: 'Supervisors' })

describe('UsersField', () => {
  test('shows chosen people without a request and searches once it is opened', async () => {
    render(<Users initial={[cleo.userId]} known={[cleo]} />)
    expect(screen.getByText('cleo Test (cleo)')).toBeInTheDocument()
    expect(doRequest).not.toHaveBeenCalled()

    await userEvent.click(input())
    expect(await screen.findAllByRole('option')).toHaveLength(2)
    expect(doRequest).toHaveBeenCalledTimes(1)
    expect(doRequest).toHaveBeenCalledWith('/v2/users', {
      method: 'GET',
      requiresAuth: true,
      controller: expect.any(AbortController),
      params: { groups: 'advisor,supervisor', searchQuery: '', page: '0', limit: '20' },
    })
  })

  test('adds people and keeps those who are not in the results', async () => {
    render(<Users initial={[cleo.userId]} known={[cleo]} />)
    await userEvent.click(input())
    await userEvent.click(await screen.findByRole('option', { name: /ada Test/ }))
    expect(onChange).toHaveBeenLastCalledWith([cleo.userId, ada.userId])

    await userEvent.type(input(), 'ben')
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(1), { timeout: 2000 })
    expect(screen.getByText('cleo Test (cleo)')).toBeInTheDocument()
    expect(screen.getByText('ada Test (ada)')).toBeInTheDocument()

    await userEvent.keyboard('{Escape}')
    await userEvent.click(screen.getByRole('button', { name: 'Remove cleo Test (cleo)' }))
    expect(onChange).toHaveBeenLastCalledWith([ada.userId])
  })

  test('replaces the person when there can only be one', async () => {
    render(<Users initial={[cleo.userId]} known={[cleo]} single />)
    await userEvent.click(input())
    await userEvent.click(await screen.findByRole('option', { name: /ben Test/ }))
    expect(onChange).toHaveBeenLastCalledWith([ben.userId])
    expect(screen.queryByText('cleo Test (cleo)')).not.toBeInTheDocument()
  })

  test('keeps the only person when they are chosen again', async () => {
    render(<Users initial={[ben.userId]} known={[ben]} single />)
    await userEvent.click(input())
    await userEvent.click(await screen.findByRole('option', { name: /ben Test/ }))
    expect(onChange).not.toHaveBeenCalled()
    expect(
      screen.getByRole('button', { name: /^Remove ben Test/, hidden: true }),
    ).toBeInTheDocument()
  })

  test('says when nobody was found, and why a search failed', async () => {
    respond([])
    render(<Users />)
    await userEvent.click(input())
    expect(await screen.findByText('Nobody found')).toBeInTheDocument()
    expect(showSimpleError).not.toHaveBeenCalled()

    doRequest.mockResolvedValue({ ok: false, status: 500, error: new Error('Server is busy') })
    await userEvent.type(input(), 'x')
    await waitFor(() => expect(showSimpleError).toHaveBeenCalledTimes(1), { timeout: 2000 })
  })

  test('does not fail for a chosen person who is not known', () => {
    render(<Users initial={['somebody']} />)
    expect(screen.getByText('Unknown person')).toBeInTheDocument()
  })

  test('cannot be opened while it is disabled', async () => {
    render(<Users disabled />)
    expect(input()).toBeDisabled()
    await userEvent.click(input())
    expect(doRequest).not.toHaveBeenCalled()
  })
})

const Students = () => {
  const [value, setValue] = useState({ userIds: [] as string[], usernames: [] as string[] })
  return (
    <StudentsField
      label='Students'
      value={value}
      onChange={(next) => {
        onChange(next)
        setValue(next)
      }}
    />
  )
}

describe('StudentsField', () => {
  const directory = [
    { username: 'new1', firstName: 'New', lastName: 'Student', email: 'new1@example.org' },
    { username: 'ada', firstName: 'ada', lastName: 'Test', existsLocally: true },
  ]

  test('looks into the directory when no student has logged in under that name', async () => {
    doRequest.mockImplementation((url: string) =>
      Promise.resolve({ ok: true, data: url === '/v2/users' ? { content: [] } : directory }),
    )
    render(<Students />)
    await userEvent.type(screen.getByRole('combobox', { name: 'Students' }), 'new')
    const option = await screen.findByRole('option', {}, { timeout: 2000 })
    expect(within(option).getByText('New Student')).toBeInTheDocument()
    expect(option).toHaveTextContent('new1@example.org')
    expect(option).toHaveTextContent('New account')
    expect(doRequest).toHaveBeenLastCalledWith(
      '/v2/users/keycloak/students',
      expect.objectContaining({ params: { searchKey: 'new' } }),
    )

    await userEvent.click(option)
    expect(onChange).toHaveBeenLastCalledWith({ userIds: [], usernames: ['new1'] })
  })

  test('does not ask the directory while it finds students or the text is too short', async () => {
    render(<Students />)
    await userEvent.click(screen.getByRole('combobox', { name: 'Students' }))
    await userEvent.click(await screen.findByRole('option', { name: /ada Test/ }))
    expect(onChange).toHaveBeenLastCalledWith({ userIds: [ada.userId], usernames: [] })
    await userEvent.type(screen.getByRole('combobox', { name: 'Students' }), 'x')
    expect(await screen.findByText('Nobody found', {}, { timeout: 2000 })).toBeInTheDocument()
    expect(doRequest).not.toHaveBeenCalledWith('/v2/users/keycloak/students', expect.anything())
  })
})
