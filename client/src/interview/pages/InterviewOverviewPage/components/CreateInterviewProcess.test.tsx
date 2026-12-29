import { beforeEach, describe, expect, test, vi } from 'vitest'
import { render, screen, userEvent } from '@/../test/render'
import { ApplicationState } from '@/core/application/requests/responses/application'
import { CreateInterviewProcess } from './CreateInterviewProcess'

const doRequest = vi.hoisted(() => vi.fn())

vi.mock('@/core/requests/request', () => ({ doRequest }))
vi.mock('@/core/utils/notification', () => ({
  showSimpleError: vi.fn(),
  showSimpleSuccess: vi.fn(),
}))

const topic = { topicId: 'topic-1', topicTitle: 'Compilers', interviewProcessExists: false }
const applicant = {
  applicationId: 'application-1',
  applicantName: 'Grace Hopper',
  state: ApplicationState.NOT_ASSESSED,
}

let isServerDown: boolean

const tryAgain = async () => {
  isServerDown = false
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
}

const chooseTopic = async () => {
  await userEvent.click(await screen.findByRole('combobox', { name: 'Topic' }))
  await userEvent.click(await screen.findByRole('option', { name: 'Compilers' }))
}

describe('CreateInterviewProcess', () => {
  beforeEach(() => {
    isServerDown = false
    doRequest.mockImplementation(
      (url: string, _options: object, done: (response: object) => void) => {
        const content = url.includes('/topics/') ? [topic] : [applicant]
        done(isServerDown ? { ok: false, status: 500 } : { ok: true, data: { content } })
        return () => undefined
      },
    )
  })

  const open = () => render(<CreateInterviewProcess opened onClose={vi.fn()} onCreated={vi.fn()} />)

  test('offers the topics again after they could not be loaded', async () => {
    isServerDown = true
    open()
    expect(await screen.findByText('The topics could not be loaded')).toBeVisible()
    expect(screen.queryByPlaceholderText('Loading topics')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Create interview process' })).toBeDisabled()

    await tryAgain()
    await chooseTopic()
    expect(await screen.findByRole('checkbox', { name: 'Grace Hopper' })).toBeVisible()
  })

  test('does not claim that nobody applied when the applicants could not be loaded', async () => {
    open()
    isServerDown = true
    await chooseTopic()
    expect(await screen.findByText('The applicants could not be loaded')).toBeVisible()
    expect(screen.queryByText(/There are no open applications/)).not.toBeInTheDocument()

    await tryAgain()
    expect(await screen.findByRole('checkbox', { name: 'Grace Hopper' })).toBeVisible()
  })
})
