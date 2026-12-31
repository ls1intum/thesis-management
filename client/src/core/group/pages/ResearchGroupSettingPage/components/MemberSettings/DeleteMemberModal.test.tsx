import { beforeEach, describe, expect, test, vi } from 'vitest'
import { MemoryRouter } from 'react-router'
import { render, screen, userEvent, within } from '@/../test/render'
import type { ApiResponse } from '@/core/requests/request'
import DeleteMemberModal from './DeleteMemberModal'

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

const onConfirm = vi.fn(() => Promise.resolve())

const renderModal = (opened = true) =>
  render(
    <MemoryRouter>
      <DeleteMemberModal
        name='Ada Lovelace'
        openWorkPath='/v2/research-groups/group-1/members/user-1/open-work'
        opened={opened}
        onClose={vi.fn()}
        onConfirm={onConfirm}
      />
    </MemoryRouter>,
  )

const expectRemovable = async () => {
  await userEvent.click(screen.getByRole('button', { name: 'Remove member' }))
  expect(onConfirm).toHaveBeenCalledOnce()
}

describe('DeleteMemberModal', () => {
  beforeEach(() => {
    doRequest.mockReset()
    onConfirm.mockClear()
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

  test('counts private theses that cannot be opened', () => {
    answerWith({ ok: true, data: { hiddenTheses: 1 } })
    renderModal()

    expect(screen.getByText(/stay assigned to Ada Lovelace/)).toBeVisible()
    expect(screen.getByText('1 private thesis that you cannot open')).toBeVisible()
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
