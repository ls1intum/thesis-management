import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, userEvent, waitFor } from '@/../test/render'
import type { IApplication } from '@/core/application/requests/responses/application'
import { RejectApplicationDialog } from './RejectApplicationDialog'

const doRequest = vi.hoisted(() => vi.fn())
vi.mock('@/core/requests/request', () => ({ doRequest }))

const onClose = vi.fn()

const renderDialog = () =>
  render(
    <RejectApplicationDialog
      application={
        {
          applicationId: 'a1',
          user: { userId: 's1', firstName: 'Ada', lastName: 'Lovelace' },
          topic: { topicId: 't1', title: 'Code review' },
        } as unknown as IApplication
      }
      opened
      onClose={onClose}
      onRejected={vi.fn()}
    />,
  )

const addMessage = () => screen.queryByRole('button', { name: 'Add a personal message' })
const messageField = () => screen.queryByRole('textbox', { name: 'Personal message' })
const notifyStudent = () => screen.getByRole('checkbox', { name: 'Notify student' })
const reject = () => userEvent.click(screen.getByRole('button', { name: 'Reject application' }))

const openField = async () => {
  await userEvent.click(screen.getByRole('button', { name: 'Add a personal message' }))
  return screen.getByRole('textbox', { name: 'Personal message' })
}

const expectRequest = (data: object) =>
  expect(doRequest).toHaveBeenCalledExactlyOnceWith('/v2/applications/a1/reject', {
    method: 'PUT',
    requiresAuth: true,
    data: { reason: 'FAILED_TOPIC_REQUIREMENTS', ...data },
  })

beforeEach(() => {
  vi.clearAllMocks()
  doRequest.mockResolvedValue({ ok: true, status: 200, data: [] })
})

afterEach(() => vi.unstubAllGlobals())

describe('RejectApplicationDialog', () => {
  it('only offers a message while the student is notified', async () => {
    renderDialog()
    expect(addMessage()).toBeVisible()
    expect(messageField()).not.toBeInTheDocument()

    await userEvent.click(notifyStudent())
    expect(addMessage()).not.toBeInTheDocument()
  })

  it('sends the message', async () => {
    renderDialog()
    const field = await openField()
    expect(field).toHaveFocus()
    expect(field).toHaveAccessibleDescription('Added to the email to the student.')

    await userEvent.type(field, ' Try again{Enter}next term ')
    await reject()
    expectRequest({ notifyUser: true, message: 'Try again\nnext term' })
  })

  it('sends no message if it is blank', async () => {
    renderDialog()
    await userEvent.type(await openField(), '  ')
    await reject()
    expectRequest({ notifyUser: true })
  })

  it('neither checks nor sends the message without an email, but keeps it', async () => {
    renderDialog()
    const text = 'a'.repeat(2001)
    await userEvent.click(await openField())
    await userEvent.paste(text)

    await userEvent.click(notifyStudent())
    expect(messageField()).not.toBeInTheDocument()

    await userEvent.click(notifyStudent())
    expect(messageField()).toHaveValue(text)
    expect(notifyStudent()).toHaveFocus()

    await userEvent.click(notifyStudent())
    await reject()
    expectRequest({ notifyUser: false })
  })

  it('does not reject while the message is too long', async () => {
    renderDialog()
    const field = await openField()
    await userEvent.click(field)
    await userEvent.paste('a'.repeat(2001))
    await reject()
    expect(field).toHaveAccessibleDescription('Use at most 2000 characters.')
    expect(doRequest).not.toHaveBeenCalled()

    await userEvent.type(field, '{Backspace}')
    await reject()
    expectRequest({ notifyUser: true, message: 'a'.repeat(2000) })
  })

  it('does not lose a message when somebody closes the dialog by accident', async () => {
    // jsdom cannot animate
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    renderDialog()
    await userEvent.type(await openField(), 'Good luck')
    await userEvent.keyboard('{Escape}')
    expect(onClose).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('button', { name: 'Discard' }))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(doRequest).not.toHaveBeenCalled()
  })
})
