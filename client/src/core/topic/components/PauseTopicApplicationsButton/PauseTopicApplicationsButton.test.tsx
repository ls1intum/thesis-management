import { beforeEach, describe, expect, test, vi } from 'vitest'

// Supervisors pause new applications for an open topic, optionally until a resume date, and resume
// them later. The button only appears for open and paused topics.

const requestMock = vi.hoisted(() => ({ doRequest: vi.fn() }))
const notifyMock = vi.hoisted(() => ({ showSimpleError: vi.fn(), showSimpleSuccess: vi.fn() }))

vi.mock('@/core/requests/request', () => requestMock)
vi.mock('@/core/requests/handler', () => ({
  getApiResponseErrorMessage: () => 'The resume date must be in the future.',
}))
vi.mock('@/core/utils/notification', () => notifyMock)

import { renderWithProviders, screen, userEvent, waitFor } from '@/../test/render'
import PauseTopicApplicationsButton from '@/core/topic/components/PauseTopicApplicationsButton/PauseTopicApplicationsButton'
import type { ITopicOverview } from '@/core/topic/requests/responses/topic'
import { TopicState } from '@/core/topic/requests/responses/topic'

const topic = (state: TopicState): ITopicOverview => ({
  topicId: 'topic-1',
  title: 'Topic',
  state,
  createdAt: '2026-12-01T00:00:00Z',
  applicationDeadline: null,
  supervisors: [],
  examiners: [],
})

const okResponse = (state: TopicState) => ({
  ok: true as const,
  status: 200,
  data: { ...topic(state), researchGroup: { id: 'rg', name: 'RG' } },
})

describe('PauseTopicApplicationsButton', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  test('pauses an open topic without a resume date', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    requestMock.doRequest.mockResolvedValueOnce(okResponse(TopicState.PAUSED))

    renderWithProviders(
      <PauseTopicApplicationsButton topic={topic(TopicState.OPEN)} onChange={onChange} />,
    )
    await user.click(screen.getByRole('button', { name: 'Pause applications' }))
    expect(await screen.findByLabelText('Resume date')).toBeInTheDocument()
    const submitButtons = screen.getAllByRole('button', { name: 'Pause applications' })
    await user.click(submitButtons[submitButtons.length - 1])

    await waitFor(() =>
      expect(requestMock.doRequest).toHaveBeenCalledWith('/v2/topics/topic-1/pause', {
        method: 'PUT',
        requiresAuth: true,
        data: { resumeAt: null },
      }),
    )
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ state: TopicState.PAUSED }))
    expect(notifyMock.showSimpleSuccess).toHaveBeenCalledWith('Applications paused')
  })

  test('sends the start of the selected resume day', async () => {
    const user = userEvent.setup()
    requestMock.doRequest.mockResolvedValueOnce(okResponse(TopicState.PAUSED))

    renderWithProviders(<PauseTopicApplicationsButton topic={topic(TopicState.OPEN)} />)
    await user.click(screen.getByRole('button', { name: 'Pause applications' }))
    const resumeDateInput = await screen.findByLabelText('Resume date')
    await user.type(resumeDateInput, '2099-01-15')
    await user.tab()
    const submitButtons = screen.getAllByRole('button', { name: 'Pause applications' })
    await user.click(submitButtons[submitButtons.length - 1])

    await waitFor(() =>
      expect(requestMock.doRequest).toHaveBeenCalledWith('/v2/topics/topic-1/pause', {
        method: 'PUT',
        requiresAuth: true,
        data: { resumeAt: new Date(2099, 0, 15).toISOString() },
      }),
    )
  })

  test('does not pause a topic with a resume date in the past', async () => {
    const user = userEvent.setup()
    renderWithProviders(<PauseTopicApplicationsButton topic={topic(TopicState.OPEN)} />)
    await user.click(screen.getByRole('button', { name: 'Pause applications' }))
    await user.type(await screen.findByLabelText('Resume date'), '2020-01-15{Enter}')

    expect(requestMock.doRequest).not.toHaveBeenCalled()
    expect(screen.getByText(/or a later day/)).toBeInTheDocument()
  })

  test('resumes a paused topic right away', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    requestMock.doRequest.mockResolvedValueOnce(okResponse(TopicState.OPEN))

    renderWithProviders(
      <PauseTopicApplicationsButton topic={topic(TopicState.PAUSED)} onChange={onChange} />,
    )
    await user.click(screen.getByRole('button', { name: 'Resume applications' }))

    await waitFor(() =>
      expect(requestMock.doRequest).toHaveBeenCalledWith('/v2/topics/topic-1/resume', {
        method: 'PUT',
        requiresAuth: true,
        data: undefined,
      }),
    )
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ state: TopicState.OPEN }))
  })

  test('shows the server error and keeps the topic unchanged when pausing fails', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    requestMock.doRequest.mockResolvedValueOnce({ ok: false, status: 400, data: undefined })

    renderWithProviders(
      <PauseTopicApplicationsButton topic={topic(TopicState.OPEN)} onChange={onChange} />,
    )
    await user.click(screen.getByRole('button', { name: 'Pause applications' }))
    await screen.findByLabelText('Resume date')
    const submitButtons = screen.getAllByRole('button', { name: 'Pause applications' })
    await user.click(submitButtons[submitButtons.length - 1])

    await waitFor(() =>
      expect(notifyMock.showSimpleError).toHaveBeenCalledWith(
        'The resume date must be in the future.',
      ),
    )
    expect(onChange).not.toHaveBeenCalled()
  })

  test('explains the effect before anything is paused', async () => {
    renderWithProviders(<PauseTopicApplicationsButton topic={topic(TopicState.OPEN)} />)

    await userEvent.click(screen.getByRole('button', { name: 'Pause applications' }))
    expect(await screen.findByRole('dialog', { name: 'Pause applications' })).toHaveTextContent(
      'Paused topics are hidden from the topic list and do not accept new applications.',
    )
    expect(requestMock.doRequest).not.toHaveBeenCalled()
  })

  test.each([TopicState.DRAFT, TopicState.CLOSED, TopicState.EXPIRED])(
    'renders nothing for %s topics',
    (state) => {
      renderWithProviders(<PauseTopicApplicationsButton topic={topic(state)} />)

      expect(screen.queryByRole('button')).not.toBeInTheDocument()
    },
  )
})
