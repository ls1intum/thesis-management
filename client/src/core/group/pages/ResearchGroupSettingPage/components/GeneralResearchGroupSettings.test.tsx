import { beforeEach, describe, expect, test, vi } from 'vitest'
import { MemoryRouter } from 'react-router'
import { render, screen, userEvent, waitFor } from '@/../test/render'
import SaveBar from '@/core/components/SaveBar/SaveBar'
import type { IResearchGroupPayload } from '@/core/group/components/ResearchGroupForm/useResearchGroupForm'
import type { IResearchGroup } from '@/core/group/requests/responses/researchGroup'
import GeneralResearchGroupSettings from './GeneralResearchGroupSettings'

const doRequest = vi.hoisted(() => vi.fn())

vi.mock('@/core/requests/request', () => ({ doRequest }))

const updateUser = vi.hoisted(() => vi.fn())

vi.mock('@/core/hooks/authentication', () => ({
  useAuthenticationContext: () => ({ user: { userId: 'user-1' }, updateUser }),
}))

// Choosing a person needs the directory of the university. A button for each choice is enough here.
vi.mock('@/core/group/components/ResearchGroupForm/ResearchGroupFields', () => ({
  ResearchGroupFields: ({
    form,
  }: {
    form: {
      field: (key: string) => { onChange: (value: unknown) => void }
    }
  }) => (
    <>
      <button
        type='button'
        onClick={() => form.field('head').onChange({ username: 'hopper', name: 'Grace Hopper' })}
      >
        Choose Grace
      </button>
      <button
        type='button'
        onClick={() => form.field('head').onChange({ username: 'ada', name: 'Ada Lovelace' })}
      >
        Choose Ada
      </button>
      <button
        type='button'
        onClick={() => form.field('head').onChange({ username: 'turing', name: 'Alan Turing' })}
      >
        Choose Alan
      </button>
      <button type='button' onClick={() => form.field('name').onChange('Other name')}>
        Rename
      </button>
    </>
  ),
}))

const GROUP: IResearchGroup = {
  id: 'group-1',
  name: 'Intelligent Systems',
  abbreviation: 'IS',
  campus: 'Garching',
  description: '',
  head: { userId: 'user-1', firstName: 'Ada', lastName: 'Lovelace', avatar: null },
}

const MEMBERS = [
  {
    userId: 'user-1',
    universityId: 'ada',
    firstName: 'Ada',
    lastName: 'Lovelace',
    groups: ['supervisor'],
  },
  {
    userId: 'user-2',
    universityId: 'turing',
    firstName: 'Alan',
    lastName: 'Turing',
    groups: ['advisor'],
  },
]

const puts = () =>
  doRequest.mock.calls
    .filter(([, options]) => (options as { method: string }).method === 'PUT')
    .map(([, options]) => (options as { data: IResearchGroupPayload }).data)

const onSaved = vi.fn()
const click = (name: string) => userEvent.click(screen.getByRole('button', { name }))
const question = () => screen.queryByRole('alertdialog', { name: 'Change head' })

describe('GeneralResearchGroupSettings', () => {
  beforeEach(() => {
    onSaved.mockReset()
    updateUser.mockReset()
    doRequest.mockReset()
    doRequest.mockImplementation(
      (url: string, options: { method: string }, done?: (response: unknown) => void) => {
        if (done) {
          done({
            ok: true,
            data: { theses: [{ id: 't1', title: 'A thesis' }], roles: ['EXAMINER', 'SUPERVISOR'] },
          })
          return () => undefined
        }
        return Promise.resolve({
          ok: true,
          data:
            options.method === 'GET'
              ? { content: MEMBERS }
              : { ...GROUP, head: { ...GROUP.head, userId: 'user-3' } },
        })
      },
    )
    render(
      <MemoryRouter>
        <GeneralResearchGroupSettings group={GROUP} onSaved={onSaved} />
        <SaveBar />
      </MemoryRouter>,
    )
  })

  test('asks who takes over before the head changes', async () => {
    await click('Choose Grace')
    await click('Save changes')

    await waitFor(() => expect(question()).toBeVisible())
    expect(screen.getByText(/Grace Hopper becomes the head. Ada Lovelace leaves/)).toBeVisible()
    expect(doRequest.mock.calls.at(-1)?.[0]).toBe(
      '/v2/research-groups/group-1/members/user-1/open-work',
    )
    expect(puts()).toHaveLength(0)

    await userEvent.click(screen.getByRole('combobox', { name: 'New supervisor' }))
    // The new head comes first, the previous one is not offered
    const names = (await screen.findAllByRole('option')).map((option) => option.textContent)
    expect(names).toEqual([
      expect.stringContaining('Grace Hopper'),
      expect.stringContaining('Alan Turing'),
    ])
    await userEvent.click(screen.getByRole('option', { name: /Grace Hopper/ }))
    await click('Change head')

    await waitFor(() => expect(onSaved).toHaveBeenCalledOnce())
    expect(puts()).toEqual([
      expect.objectContaining({
        headUsername: 'hopper',
        successors: { examiner: null, supervisor: 'hopper' },
      }),
    ])
    await waitFor(() => expect(question()).not.toBeInTheDocument())
    // The previous head was the user, who has fewer rights now
    expect(updateUser).toHaveBeenCalledOnce()
  })

  test('offers a member who becomes head once, also as examiner', async () => {
    await click('Choose Alan')
    await click('Save changes')
    await waitFor(() => expect(question()).toBeVisible())

    await userEvent.click(screen.getByRole('combobox', { name: 'New examiner' }))
    expect(await screen.findAllByRole('option')).toHaveLength(1)
    expect(screen.getByRole('option', { name: /Alan Turing/ })).toBeVisible()
  })

  test('keeps the changes when the question is closed', async () => {
    await click('Choose Grace')
    await click('Save changes')
    await waitFor(() => expect(question()).toBeVisible())
    await click('Close')

    await waitFor(() => expect(question()).not.toBeInTheDocument())
    expect(puts()).toHaveLength(0)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save changes' })).toBeEnabled())
  })

  test('saves nothing when the members cannot be loaded', async () => {
    doRequest.mockResolvedValue({ ok: false, status: 500 })
    await click('Choose Ada')
    await click('Save changes')

    await waitFor(() => expect(screen.getByRole('button', { name: 'Save changes' })).toBeEnabled())
    expect(doRequest).toHaveBeenCalledOnce()
    expect(puts()).toHaveLength(0)
    expect(question()).not.toBeInTheDocument()
  })

  test.each(['Choose Ada', 'Rename'])('saves without a question: %s', async (change) => {
    await click(change)
    await click('Save changes')

    await waitFor(() => expect(puts()).toHaveLength(1))
    expect(question()).not.toBeInTheDocument()
  })
})
