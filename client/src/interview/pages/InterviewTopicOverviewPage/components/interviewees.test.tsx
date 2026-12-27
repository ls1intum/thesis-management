import { MemoryRouter, Route, Routes } from 'react-router'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { render, screen, userEvent } from '@/../test/render'
import { ApplicationState } from '@/core/application/requests/responses/application'
import InterviewProcessProvider from '@/interview/providers/InterviewProcessProvider/InterviewProcessProvider'
import AddIntervieweesModal from './AddIntervieweesModal'
import AssignIntervieweeToSlotModal from './AssignIntervieweeToSlotModal'
import IntervieweesList from './IntervieweesList'

const doRequest = vi.hoisted(() => vi.fn())

vi.mock('@/core/requests/request', () => ({ doRequest }))
vi.mock('@/core/utils/notification', () => ({
  showSimpleError: vi.fn(),
  showSimpleSuccess: vi.fn(),
}))
vi.mock('@/core/application/providers/ApplicationsProvider/ApplicationsProvider', () => ({
  default: ({ children }: { children: ReactNode }) => children,
}))

const noop = () => undefined

const ada = {
  intervieweeId: 'interviewee-1',
  applicationId: 'application-1',
  applicationState: ApplicationState.INTERVIEWING,
  user: { userId: 'user-1', firstName: 'Ada', lastName: 'Lovelace' },
}
const applicant = {
  applicationId: 'application-2',
  applicantName: 'Grace Hopper',
  state: ApplicationState.NOT_ASSESSED,
}
const slot = {
  slotId: 'slot-1',
  startDate: new Date('2030-01-07T09:00:00'),
  endDate: new Date('2030-01-07T09:30:00'),
  bookedBy: null,
}

let isServerDown: boolean

const renderInProcess = (element: ReactNode) => {
  render(
    <MemoryRouter initialEntries={['/interviews/process-1']}>
      <Routes>
        <Route
          path='/interviews/:processId'
          element={
            <InterviewProcessProvider autoFetchInterviewees={false}>
              {element}
            </InterviewProcessProvider>
          }
        />
      </Routes>
    </MemoryRouter>,
  )
}

const tryAgain = async () => {
  isServerDown = false
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
}

describe('People of an interview process that could not be loaded', () => {
  beforeEach(() => {
    isServerDown = true
    doRequest.mockImplementation(
      (url: string, _options: object, done: (response: object) => void) => {
        const content = url.endsWith('/interview-applications') ? [applicant] : [ada]
        done(isServerDown ? { ok: false, status: 500 } : { ok: true, data: { content } })
        return noop
      },
    )
  })

  test('the list of interviewees does not claim that there is nobody', async () => {
    renderInProcess(<IntervieweesList />)
    expect(await screen.findByText('The interviewees could not be loaded')).toBeVisible()
    expect(screen.queryByText('No interviewees found')).not.toBeInTheDocument()

    await tryAgain()
    expect(await screen.findByRole('link', { name: /Ada Lovelace/ })).toBeVisible()
  })

  test('the dialog for a slot does not claim that everybody has one', async () => {
    renderInProcess(
      <AssignIntervieweeToSlotModal slot={slot} assignModalOpen setAssignModalOpen={noop} />,
    )
    expect(await screen.findByText('The interviewees could not be loaded')).toBeVisible()
    expect(screen.queryByText(/There is nobody without a slot/)).not.toBeInTheDocument()

    await tryAgain()
    expect(await screen.findByRole('radio', { name: 'Ada Lovelace' })).toBeVisible()
  })

  test('the dialog for more interviewees does not claim that there are no applicants', async () => {
    renderInProcess(<AddIntervieweesModal opened closeModal={noop} />)
    expect(await screen.findByText('The applicants could not be loaded')).toBeVisible()
    expect(screen.queryByText(/There are no more applicants/)).not.toBeInTheDocument()

    await tryAgain()
    expect(await screen.findByRole('checkbox', { name: 'Grace Hopper' })).toBeVisible()
  })
})
