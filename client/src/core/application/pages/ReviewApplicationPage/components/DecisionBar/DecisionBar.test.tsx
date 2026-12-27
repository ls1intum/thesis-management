import { createRef } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders, screen, userEvent, waitFor } from '@/../test/render'
import type { IApplication } from '@/core/application/requests/responses/application'
import { ApplicationState } from '@/core/application/requests/responses/application'
import { DecisionBar } from './DecisionBar'

const doRequest = vi.hoisted(() => vi.fn())
vi.mock('@/core/requests/request', () => ({ doRequest }))
vi.mock('@/core/hooks/authentication', () => ({ useLoggedInUser: () => ({ userId: 'me' }) }))

const onChange = vi.fn()

const renderBar = (changes: Partial<IApplication>) => {
  const application = {
    applicationId: 'a1',
    user: { userId: 's1', firstName: 'Ada', lastName: 'Lovelace' },
    state: ApplicationState.NOT_ASSESSED,
    topic: { topicId: 't1', title: 'Code review' },
    ...changes,
  } as unknown as IApplication

  renderWithProviders(
    <DecisionBar application={application} onChange={onChange} afterDecision={createRef()} />,
  )
}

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

  it('says why there are no interviews for a suggested topic', () => {
    renderBar({ topic: null })
    expect(screen.getByRole('button', { name: 'Add to interviews' })).toBeDisabled()
    expect(screen.getByText(/not available for suggested topics/)).toBeInTheDocument()
  })

  it('only leaves the decision to somebody who was interviewed, and nothing afterwards', () => {
    renderBar({ state: ApplicationState.INTERVIEWING })
    expect(buttons()).toEqual(['Accept…', 'Reject…'])
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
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
})
