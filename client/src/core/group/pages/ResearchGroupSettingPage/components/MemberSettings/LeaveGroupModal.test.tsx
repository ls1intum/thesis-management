import { beforeEach, describe, expect, test, vi } from 'vitest'
import { MemoryRouter } from 'react-router'
import { render, screen, userEvent, within } from '@/../test/render'
import type { ApiResponse } from '@/core/requests/request'
import { LeaveGroupModal } from './LeaveGroupModal'

const doRequest = vi.hoisted(() => vi.fn())

vi.mock('@/core/requests/request', () => ({ doRequest }))

const GENERIC_WARNING = /They might still have open theses and topics/

const answerWith = (response: Partial<ApiResponse<unknown>>) =>
  doRequest.mockImplementation((_url, _options, done: (response: unknown) => void) => {
    done(response)
    return () => undefined
  })

const works = (kind: string, count: number) =>
  Array.from({ length: count }, (_, index) => ({
    id: `${kind}-${index + 1}`,
    title: `Title of ${kind} ${index + 1}`,
  }))

const SUCCESSORS = [
  { username: 'hopper', name: 'Grace Hopper', isExaminer: true },
  { username: 'turing', name: 'Alan Turing', isExaminer: false },
]

const onConfirm = vi.fn(() => Promise.resolve(true))
const onClose = vi.fn()

const renderModal = (opened = true) =>
  render(
    <MemoryRouter>
      <LeaveGroupModal
        title='Remove member'
        question='Ada Lovelace leaves the research group.'
        successors={SUCCESSORS}
        name='Ada Lovelace'
        openWorkPath='/v2/research-groups/group-1/members/user-1/open-work'
        opened={opened}
        onClose={onClose}
        onConfirm={onConfirm}
      />
    </MemoryRouter>,
  )

const expectRemovable = async () => {
  await userEvent.click(screen.getByRole('button', { name: 'Remove member' }))
  expect(onConfirm).toHaveBeenCalledExactlyOnceWith({ examiner: null, supervisor: null })
  expect(onClose).toHaveBeenCalledOnce()
}

/** The names that a field offers. */
const choicesOf = async (label: string) => {
  await userEvent.click(screen.getByRole('combobox', { name: label }))
  return (await screen.findAllByRole('option')).map((option) => option.textContent)
}

describe('LeaveGroupModal', () => {
  beforeEach(() => {
    doRequest.mockReset()
    onConfirm.mockClear()
    onClose.mockClear()
  })

  test('links the open topics and theses of the member', () => {
    answerWith({ ok: true, data: { topics: works('topic', 1), theses: works('thesis', 2) } })
    renderModal()

    expect(doRequest.mock.calls[0][0]).toBe('/v2/research-groups/group-1/members/user-1/open-work')
    expect(screen.getByText(/stay assigned to Ada Lovelace/)).toBeVisible()
    const topics = within(screen.getByRole('list', { name: 'Open topics' }))
    expect(topics.getByRole('link', { name: 'Title of topic 1' })).toHaveAttribute(
      'href',
      '/topics/topic-1',
    )
    const theses = within(screen.getByRole('list', { name: 'Open theses' }))
    expect(theses.getAllByRole('link')).toHaveLength(2)
    expect(theses.getByRole('link', { name: 'Title of thesis 2' })).toHaveAttribute(
      'href',
      '/theses/thesis-2',
    )
    expect(screen.queryByText(GENERIC_WARNING)).not.toBeInTheDocument()
  })

  test('shows long lists completely and leaves out empty ones', () => {
    answerWith({ ok: true, data: { theses: works('thesis', 8) } })
    renderModal()

    expect(screen.getAllByRole('link')).toHaveLength(8)
    expect(screen.getByText('Open theses').parentElement).toHaveTextContent('Open theses (8)')
    expect(screen.queryByRole('list', { name: 'Open topics' })).not.toBeInTheDocument()
  })

  test('counts theses that cannot be opened', () => {
    answerWith({ ok: true, data: { hiddenTheses: 1 } })
    renderModal()

    expect(screen.getByText(/stay assigned to Ada Lovelace/)).toBeVisible()
    expect(screen.getByText('1 thesis that you cannot open or hand over')).toBeVisible()
    expect(screen.queryByText(/unless you choose/)).not.toBeInTheDocument()
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
  })

  test('hands over to the people who were chosen', async () => {
    answerWith({
      ok: true,
      data: { theses: works('thesis', 1), roles: ['EXAMINER', 'SUPERVISOR'] },
    })
    renderModal()

    expect(screen.getByText(/unless you choose who takes them over/)).toBeVisible()
    // Only examiners can examine
    expect(await choicesOf('New examiner')).toEqual([expect.stringContaining('Grace Hopper')])
    await userEvent.click(screen.getByRole('option', { name: /Grace Hopper/ }))
    expect(await choicesOf('New supervisor')).toHaveLength(2)
    await userEvent.click(screen.getByRole('option', { name: /Alan Turing/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Remove member' }))

    expect(onConfirm).toHaveBeenCalledExactlyOnceWith({ examiner: 'hopper', supervisor: 'turing' })
  })

  test('asks only for the roles that the member has', () => {
    answerWith({ ok: true, data: { topics: works('topic', 1), roles: ['SUPERVISOR'] } })
    renderModal()

    expect(screen.getByRole('combobox', { name: 'New supervisor' })).toBeVisible()
    expect(screen.queryByRole('combobox', { name: 'New examiner' })).not.toBeInTheDocument()
  })

  test('stays open when it failed', async () => {
    answerWith({ ok: true, data: {} })
    onConfirm.mockResolvedValueOnce(false)
    renderModal()

    await userEvent.click(screen.getByRole('button', { name: 'Remove member' }))

    expect(onConfirm).toHaveBeenCalledOnce()
    expect(onClose).not.toHaveBeenCalled()
  })

  test('says so when there is no open work', () => {
    answerWith({ ok: true, data: { hiddenTheses: 0 } })
    renderModal()

    expect(screen.getByText('They have no open topics or theses in this group.')).toBeVisible()
    expect(screen.queryByText(/stay assigned/)).not.toBeInTheDocument()
  })

  test('shows the general warning when the open work could not be loaded', async () => {
    answerWith({ ok: false, status: 500 })
    renderModal()

    expect(screen.getByText(GENERIC_WARNING)).toBeVisible()
    await expectRemovable()
  })

  test('can be confirmed while the open work is loading', async () => {
    doRequest.mockReturnValue(() => undefined)
    renderModal()

    expect(screen.getByText(/Looking for open topics and theses/)).toBeVisible()
    await expectRemovable()
  })

  test('loads nothing before it is opened', () => {
    renderModal(false)

    expect(doRequest).not.toHaveBeenCalled()
  })
})
