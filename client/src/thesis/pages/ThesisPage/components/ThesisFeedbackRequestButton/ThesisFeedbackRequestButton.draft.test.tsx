import { describe, expect, test, vi, beforeEach } from 'vitest'

// Feedback typed or imported into the "Request changes" dialog is only saved by its submit button.
// These tests cover what keeps it from being lost silently (#1472): the "not saved yet" notice, the
// sessionStorage draft that survives leaving the page, and the warning before the tab is closed.

const requestMock = vi.hoisted(() => ({
  doRequest: vi.fn(),
}))

const handlerMock = vi.hoisted(() => ({
  getApiResponseErrorMessage: vi.fn(),
  ApiError: class ApiError extends Error {},
}))

const notifyMock = vi.hoisted(() => ({
  showSimpleError: vi.fn(),
  showSimpleSuccess: vi.fn(),
}))

vi.mock('@/core/requests/request', () => requestMock)
vi.mock('@/core/requests/handler', () => handlerMock)
vi.mock('@/core/utils/notification', () => notifyMock)
vi.mock('@/core/config/global', () => ({ GLOBAL_CONFIG: { ai_enabled: false } }))
vi.mock('@/core/hooks/authentication', () => ({ useLoggedInUser: () => ({ userId: 'user-1' }) }))

// Runs the save action for real, so a successful save can be observed.
vi.mock('@/thesis/providers/ThesisProvider/hooks', () => ({
  useLoadedThesisContext: () => ({
    thesis: { thesisId: 'thesis-1', feedback: [] },
    access: { student: false, supervisor: true, examiner: false },
    updateThesis: vi.fn(),
  }),
  useThesisUpdateAction: (action: () => Promise<unknown>) => [
    false,
    () => {
      void action()
    },
  ],
}))

import { renderWithProviders, screen, userEvent, waitFor } from '@/../test/render'
import ThesisFeedbackRequestButton from '@/thesis/pages/ThesisPage/components/ThesisFeedbackRequestButton/ThesisFeedbackRequestButton'
import { feedbackDraftKey } from '@/thesis/pages/ThesisPage/components/ThesisFeedbackRequestButton/feedbackDraft'

const FEEDBACK_PLACEHOLDER = 'Describe the change you want the student to make…'
const DRAFT_KEY = feedbackDraftKey('user-1', 'thesis-1', 'THESIS')

const openModal = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(screen.getAllByRole('button', { name: 'Request changes' })[0])
  await screen.findByRole('heading', { name: 'New changes' })
}

/** The submit button inside the dialog (the first match is the button that opens it). */
const submitButton = () => {
  const buttons = screen.getAllByRole('button', { name: 'Request changes' })
  return buttons[buttons.length - 1]
}

const fireBeforeUnload = () => {
  const event = new Event('beforeunload', { cancelable: true })
  window.dispatchEvent(event)
  return event
}

describe('ThesisFeedbackRequestButton — unsaved feedback', () => {
  beforeEach(() => {
    window.sessionStorage.clear()
    vi.clearAllMocks()
  })

  test('marks typed feedback as not saved yet', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ThesisFeedbackRequestButton type='THESIS' />)
    await openModal(user)

    expect(screen.queryByText('Not saved yet.')).not.toBeInTheDocument()

    await user.type(screen.getByPlaceholderText(FEEDBACK_PLACEHOLDER), 'Explain the method')

    expect(screen.getByText('Not saved yet.')).toBeInTheDocument()
  })

  test('restores the draft after leaving the page and coming back', async () => {
    const user = userEvent.setup()
    const { unmount } = renderWithProviders(<ThesisFeedbackRequestButton type='THESIS' />)
    await openModal(user)
    await user.type(screen.getByPlaceholderText(FEEDBACK_PLACEHOLDER), 'Explain the method')

    // Navigating away unmounts the thesis page without closing the dialog.
    unmount()
    renderWithProviders(<ThesisFeedbackRequestButton type='THESIS' />)
    await openModal(user)

    expect(screen.getByPlaceholderText(FEEDBACK_PLACEHOLDER)).toHaveValue('Explain the method')
    expect(screen.getByText(/Your draft from .* was restored/)).toBeInTheDocument()
  })

  test('keeps drafts of other feedback types apart', async () => {
    const user = userEvent.setup()
    const { unmount } = renderWithProviders(<ThesisFeedbackRequestButton type='THESIS' />)
    await openModal(user)
    await user.type(screen.getByPlaceholderText(FEEDBACK_PLACEHOLDER), 'Explain the method')
    unmount()

    renderWithProviders(<ThesisFeedbackRequestButton type='PROPOSAL' />)
    await openModal(user)

    expect(screen.getByPlaceholderText(FEEDBACK_PLACEHOLDER)).toHaveValue('')
  })

  test('"Discard draft" empties the dialog and forgets the draft', async () => {
    const user = userEvent.setup()
    const { unmount } = renderWithProviders(<ThesisFeedbackRequestButton type='THESIS' />)
    await openModal(user)
    await user.type(screen.getByPlaceholderText(FEEDBACK_PLACEHOLDER), 'Explain the method')
    unmount()
    renderWithProviders(<ThesisFeedbackRequestButton type='THESIS' />)
    await openModal(user)

    await user.click(screen.getByRole('button', { name: 'Discard draft' }))

    expect(screen.getByPlaceholderText(FEEDBACK_PLACEHOLDER)).toHaveValue('')
    expect(window.sessionStorage.getItem(DRAFT_KEY)).toBeNull()
  })

  test('forgets the draft once the changes are requested', async () => {
    const user = userEvent.setup()
    requestMock.doRequest.mockResolvedValue({ ok: true, status: 200, data: {} })
    renderWithProviders(<ThesisFeedbackRequestButton type='THESIS' />)
    await openModal(user)
    await user.type(screen.getByPlaceholderText(FEEDBACK_PLACEHOLDER), 'Explain the method')
    expect(window.sessionStorage.getItem(DRAFT_KEY)).not.toBeNull()

    await user.click(submitButton())

    await waitFor(() =>
      expect(requestMock.doRequest).toHaveBeenCalledWith(
        '/v2/theses/thesis-1/feedback',
        expect.objectContaining({ method: 'POST' }),
      ),
    )
    await waitFor(() => expect(window.sessionStorage.getItem(DRAFT_KEY)).toBeNull())
  })

  test('says what is missing instead of sending an empty request', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ThesisFeedbackRequestButton type='THESIS' />)
    await openModal(user)

    await user.click(submitButton())

    expect(screen.getByText('Describe at least one change.')).toBeInTheDocument()
    expect(screen.getByPlaceholderText(FEEDBACK_PLACEHOLDER)).toHaveFocus()
    expect(requestMock.doRequest).not.toHaveBeenCalled()
  })

  test('reopens the import panel with notes that were not imported yet', async () => {
    window.sessionStorage.setItem(
      DRAFT_KEY,
      JSON.stringify({ entries: [], editChanges: [], notes: 'Method unclear', savedAt: 1 }),
    )
    const user = userEvent.setup()
    renderWithProviders(<ThesisFeedbackRequestButton type='THESIS' />)
    await user.click(screen.getAllByRole('button', { name: 'Request changes' })[0])

    expect(await screen.findByLabelText('Your notes')).toHaveValue('Method unclear')
  })

  test('warns before the page is left only while there is unsaved work', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ThesisFeedbackRequestButton type='THESIS' />)
    await openModal(user)

    expect(fireBeforeUnload().defaultPrevented).toBe(false)

    await user.type(screen.getByPlaceholderText(FEEDBACK_PLACEHOLDER), 'Explain the method')

    expect(fireBeforeUnload().defaultPrevented).toBe(true)
  })
})
