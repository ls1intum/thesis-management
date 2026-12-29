import { Activity } from 'react'
import { beforeEach, expect, test, vi } from 'vitest'
import { act, render, screen, userEvent } from '@/../test/render'
import type { IReviewProgressEvent } from '@/core/ws/reviewProgressSocket'
import { useReviewProgress } from './useReviewProgress'

const socket = vi.hoisted(() => ({
  listener: undefined as ((event: unknown) => void) | undefined,
  unsubscribe: vi.fn(),
}))
vi.mock('@/core/ws/reviewProgressSocket', () => ({
  subscribeToReviewProgress: (_jobId: string, listener: (event: unknown) => void) => {
    socket.listener = listener
    return {
      ready: Promise.resolve(),
      unsubscribe: () => {
        socket.listener = undefined
        socket.unsubscribe()
      },
    }
  },
}))

const send = (stepId: string, status: IReviewProgressEvent['status']) =>
  act(() => socket.listener?.({ jobId: 'job', stepId, label: stepId, status, index: 0, total: 2 }))

const Review = () => {
  const { steps, start, stop } = useReviewProgress()
  return (
    <>
      <button onClick={() => void start('job')}>Start</button>
      <button onClick={stop}>Stop</button>
      <ul>
        {steps.map(({ stepId, status }) => (
          <li key={stepId}>{`${stepId}: ${status}`}</li>
        ))}
      </ul>
    </>
  )
}

const Page = ({ shown }: { shown: boolean }) => (
  <Activity mode={shown ? 'visible' : 'hidden'}>
    <Review />
  </Activity>
)

const steps = () => screen.queryAllByRole('listitem').map(({ textContent }) => textContent)

beforeEach(() => {
  socket.listener = undefined
  socket.unsubscribe.mockClear()
})

test('follows a review also while its part of the page is hidden', async () => {
  const { rerender } = render(<Page shown />)
  await userEvent.click(screen.getByRole('button', { name: 'Start' }))
  send('Structure', 'STARTED')

  rerender(<Page shown={false} />)
  // The events are not repeated, so none may be missed
  send('Structure', 'COMPLETED')
  send('Figures', 'STARTED')
  rerender(<Page shown />)

  expect(steps()).toEqual(['Structure: COMPLETED', 'Figures: STARTED'])
})

test('ends with the review', async () => {
  render(<Page shown />)
  await userEvent.click(screen.getByRole('button', { name: 'Start' }))
  await userEvent.click(screen.getByRole('button', { name: 'Stop' }))
  expect(socket.unsubscribe).toHaveBeenCalledTimes(1)
})
