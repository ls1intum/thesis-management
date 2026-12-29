import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { act, render, screen, userEvent, waitFor, within } from '@/../test/render'
import InterviewProcessProvider from '@/interview/providers/InterviewProcessProvider/InterviewProcessProvider'
import { InterviewSlots } from './InterviewSlots'

const doRequest = vi.hoisted(() => vi.fn())
const showSimpleError = vi.hoisted(() => vi.fn())

vi.mock('@/core/requests/request', () => ({ doRequest }))
vi.mock('@/core/utils/notification', () => ({ showSimpleError, showSimpleSuccess: vi.fn() }))
vi.mock('./CalendarSubscription', () => ({ CalendarSubscription: () => null }))

type Answer = (response: object) => void

/** Requests that the server has not answered yet, by method. */
let open: Record<string, Answer | undefined>

const answer = (method: string, response: object) => act(() => open[method]?.(response))

const slot = (hour: number) => {
  const startDate = new Date()
  startDate.setDate(startDate.getDate() + 1)
  startDate.setHours(hour, 0, 0, 0)
  return {
    slotId: `slot-${hour}`,
    startDate: startDate.toISOString(),
    endDate: new Date(startDate.getTime() + 30 * 60_000).toISOString(),
    location: 'Room 1',
  }
}

const editButton = () => screen.getByRole('button', { name: 'Add or edit slots' })

const renderSlots = () => {
  render(
    <MemoryRouter initialEntries={['/interviews/process-1']}>
      <Routes>
        <Route
          path='/interviews/:processId'
          element={
            <InterviewProcessProvider autoFetchInterviewees={false}>
              <InterviewSlots />
            </InterviewProcessProvider>
          }
        />
      </Routes>
    </MemoryRouter>,
  )
  return userEvent.setup()
}

const openEditor = async (user: ReturnType<typeof renderSlots>) => {
  await user.click(editButton())
  return screen.findByRole('dialog', { name: 'Add or edit slots' })
}

describe('InterviewSlots', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    open = {}
    doRequest.mockImplementation((_url: string, { method }: { method: string }, done: Answer) => {
      open[method] = done
      return () => undefined
    })
  })

  // Saving deletes the free slots that the dialog does not know
  test('opens the editor again only with the slots that were just saved', async () => {
    const user = renderSlots()
    answer('GET', { ok: true, data: [slot(9)] })

    const dialog = await openEditor(user)
    await user.click(within(dialog).getByRole('button', { name: 'Save slots' }))
    answer('POST', { ok: true, data: [] })
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    // Whoever uses the keyboard is back at the button, although it has to wait
    await waitFor(() => expect(editButton()).toHaveFocus())
    expect(editButton()).toHaveAttribute('aria-disabled', 'true')
    await user.click(editButton())
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    answer('GET', { ok: true, data: [slot(9), slot(11)] })
    expect(within(await openEditor(user)).getByText('2 slots')).toBeInTheDocument()
  })

  test('says why the server refuses the slots and keeps what was entered', async () => {
    const user = renderSlots()
    answer('GET', { ok: true, data: [slot(9)] })

    const dialog = await openEditor(user)
    const location = within(dialog).getByRole('textbox', { name: 'Location' })
    await user.clear(location)
    await user.type(location, 'Room 2')
    await user.click(within(dialog).getByRole('button', { name: 'Save slots' }))
    answer('POST', {
      ok: false,
      status: 400,
      error: new Error('Interview slots cannot overlap.'),
    })

    expect(showSimpleError).toHaveBeenCalledWith('Interview slots cannot overlap.')
    expect(dialog).toBeVisible()
    expect(location).toHaveValue('Room 2')
    expect(within(dialog).getByRole('button', { name: 'Save slots' })).toBeEnabled()
  })

  test('loads the slots again after that failed', async () => {
    const user = renderSlots()
    answer('GET', { ok: false, status: 500 })
    expect(screen.getByText('The interview slots could not be loaded')).toBeVisible()
    expect(editButton()).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Try again' }))
    answer('GET', { ok: true, data: [slot(9)] })
    expect(screen.getByText('Bookable')).toBeVisible()
    expect(editButton()).toBeEnabled()
  })
})
