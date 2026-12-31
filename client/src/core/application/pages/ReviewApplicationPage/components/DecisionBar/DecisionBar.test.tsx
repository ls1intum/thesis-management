import { createRef } from 'react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, userEvent, waitFor } from '@/../test/render'
import type { IApplication } from '@/core/application/requests/responses/application'
import { ApplicationState } from '@/core/application/requests/responses/application'
import { DecisionBar } from './DecisionBar'

const doRequest = vi.hoisted(() => vi.fn())
vi.mock('@/core/requests/request', () => ({ doRequest }))
vi.mock('@/core/hooks/authentication', () => ({ useLoggedInUser: () => ({ userId: 'me' }) }))

const onChange = vi.fn()

const bar = (changes: Partial<IApplication>) => {
  const application = {
    applicationId: 'a1',
    user: { userId: 's1', firstName: 'Ada', lastName: 'Lovelace' },
    state: ApplicationState.NOT_ASSESSED,
    topic: { topicId: 't1', title: 'Code review' },
    ...changes,
  } as unknown as IApplication

  return (
    <MemoryRouter>
      <DecisionBar application={application} onChange={onChange} afterDecision={createRef()} />
    </MemoryRouter>
  )
}
const renderBar = (changes: Partial<IApplication>) => render(bar(changes))

const buttons = () => screen.queryAllByRole('button').map((button) => button.textContent)

beforeEach(() => {
  vi.clearAllMocks()
  doRequest.mockResolvedValue({ ok: true, status: 200, data: [] })
})

describe('DecisionBar', () => {
  it('offers every decision once for a new application', async () => {
    renderBar({})
    expect(buttons()).toEqual(['Accept…', 'Add to interviews', 'Reject…'])
    expect(screen.getByRole('combobox', { name: 'Your review' })).toHaveTextContent('Not reviewed')

    await userEvent.click(screen.getByRole('button', { name: 'Add to interviews' }))
    expect(doRequest).toHaveBeenCalledWith('/v2/interview-process', {
      method: 'POST',
      requiresAuth: true,
      data: { topicId: 't1', intervieweeApplicationIds: ['a1'] },
    })
    await waitFor(() =>
      expect(onChange).toHaveBeenCalledWith(
        expect.objectContaining({ state: ApplicationState.INTERVIEWING }),
      ),
    )
  })

  it('only offers interviews that are already running if the group turned them off', () => {
    doRequest.mockReturnValue(() => undefined)
    const researchGroup = { interviewsEnabled: false } as IApplication['researchGroup']
    const { rerender } = renderBar({ researchGroup, topic: null })
    expect(buttons()).toEqual(['Accept…', 'Reject…'])
    expect(screen.queryByText(/Interviews are not available/)).not.toBeInTheDocument()

    rerender(bar({ researchGroup, state: ApplicationState.INTERVIEWING }))
    expect(screen.getByRole('link', { name: /interviews/i })).toBeVisible()
  })

  it('says why there are no interviews for a suggested topic', () => {
    renderBar({ topic: null })
    expect(screen.getByRole('button', { name: 'Add to interviews' })).toBeDisabled()
    expect(screen.getByText(/not available for suggested topics/)).toBeInTheDocument()
  })

  it('leads to the interviews of the topic once the student is added, and keeps its shape', async () => {
    const answers: Record<string, unknown> = {
      content: [
        { interviewProcessId: 'p0', topicTitle: 'Code review with language models' },
        { interviewProcessId: 'p1', topicTitle: 'Code review' },
      ],
    }
    doRequest.mockImplementation((_url, _options, callback?: (response: unknown) => void) => {
      callback?.({ ok: true, status: 200, data: answers })
      return callback ? () => undefined : Promise.resolve({ ok: true, status: 200, data: {} })
    })
    const { rerender } = renderBar({})
    await userEvent.click(screen.getByRole('button', { name: 'Add to interviews' }))
    await waitFor(() => expect(onChange).toHaveBeenCalled())

    rerender(bar({ state: ApplicationState.INTERVIEWING }))
    const link = screen.getByRole('link', { name: 'Open interviews' })
    await waitFor(() => expect(link).toHaveAttribute('href', '/interviews/p1'))
    expect(link).toHaveFocus()
    expect(buttons()).toEqual(['Accept…', 'Reject…'])
    expect(screen.getByRole('combobox', { name: 'Your review' })).toHaveAttribute('data-disabled')
  })

  it('knows the interviews that it has just added the student to', async () => {
    // They are missing in the list of somebody who has no role in the topic
    doRequest.mockImplementation((_url, _options, callback?: (response: unknown) => void) => {
      callback?.({ ok: true, status: 200, data: {} })
      const data = { interviewProcessId: 'p2' }
      return callback ? () => undefined : Promise.resolve({ ok: true, status: 200, data })
    })
    const { rerender } = renderBar({})
    await userEvent.click(screen.getByRole('button', { name: 'Add to interviews' }))
    await waitFor(() => expect(onChange).toHaveBeenCalled())

    rerender(bar({ state: ApplicationState.INTERVIEWING }))
    expect(screen.getByRole('link', { name: 'Open interviews' })).toHaveAttribute(
      'href',
      '/interviews/p2',
    )
  })

  it('leads to all interviews if it does not know which ones belong to the topic', () => {
    doRequest.mockImplementation((_url, _options, callback?: (response: unknown) => void) => {
      callback?.({ ok: false, status: 500 })
      return () => undefined
    })
    renderBar({ state: ApplicationState.INTERVIEWING })
    expect(screen.getByRole('link', { name: 'Open interviews' })).toHaveAttribute(
      'href',
      '/interviews',
    )
  })

  it.each([ApplicationState.ACCEPTED, ApplicationState.REJECTED])('is gone for %s', (state) => {
    renderBar({ state })
    expect(buttons()).toEqual([])
  })

  it.each([
    [{ topicId: 't1' } as IApplication['topic'], 'FAILED_TOPIC_REQUIREMENTS'],
    [null, 'TITLE_NOT_INTERESTING'],
  ])('rejects with a reason that fits the topic', async (topic, reason) => {
    renderBar({ topic })
    await userEvent.click(screen.getByRole('button', { name: 'Reject…' }))
    expect(await screen.findAllByRole('radio')).toHaveLength(3)

    await userEvent.click(screen.getByRole('button', { name: 'Reject application' }))
    expect(doRequest).toHaveBeenCalledWith('/v2/applications/a1/reject', {
      method: 'PUT',
      requiresAuth: true,
      data: { reason, notifyUser: true },
    })
  })

  it.each(['Accept…', 'Reject…'])(
    '"%s" names the student, and closes if another application takes the place',
    async (button) => {
      const { rerender } = renderBar({})
      await userEvent.click(screen.getByRole('button', { name: button }))
      expect(await screen.findByRole('dialog')).toHaveTextContent('Ada Lovelace')

      rerender(bar({ applicationId: 'a2' }))
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      expect(doRequest).not.toHaveBeenCalled()
    },
  )

  it('keeps a comment that was saved while the student was added to the interviews', async () => {
    let answer: (response: unknown) => void = () => undefined
    doRequest.mockReturnValue(new Promise((resolve) => (answer = resolve)))
    const { rerender } = renderBar({ comment: '' })
    await userEvent.click(screen.getByRole('button', { name: 'Add to interviews' }))

    rerender(bar({ comment: 'Knows Java' }))
    answer({ ok: true, status: 200, data: {} })
    await waitFor(() =>
      expect(onChange).toHaveBeenCalledWith(
        expect.objectContaining({ state: ApplicationState.INTERVIEWING, comment: 'Knows Java' }),
      ),
    )
  })

  it('does not wait for the previous application', async () => {
    doRequest.mockReturnValue(new Promise(() => undefined))
    const { rerender } = renderBar({})
    await userEvent.click(screen.getByRole('button', { name: 'Add to interviews' }))
    expect(screen.getByRole('button', { name: /Add to interviews/ })).toHaveAttribute('aria-busy')

    rerender(bar({ applicationId: 'a2' }))
    expect(screen.getByRole('button', { name: 'Add to interviews' })).not.toHaveAttribute(
      'aria-busy',
    )
  })
})
