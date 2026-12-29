import { beforeEach, expect, test, vi } from 'vitest'
import { render, screen, userEvent, waitFor, within } from '@/../test/render'
import AdminPage from './AdminPage'

const requests = vi.hoisted(() => vi.fn())
const preview = vi.hoisted(() => ({ current: {} as object }))
const showSimpleSuccess = vi.hoisted(() => vi.fn())

vi.mock('@/core/utils/notification', () => ({ showSimpleError: vi.fn(), showSimpleSuccess }))
vi.mock('@/core/requests/request', () => ({
  doRequest: (url: string, options: { method: string }, callback?: (response: unknown) => void) => {
    requests(options.method, url)
    const data = url.endsWith('/preview')
      ? preview.current
      : url === '/v2/users'
        ? { content: [{ userId: 'u1', firstName: 'Ada', lastName: 'Test', universityId: 'ada' }] }
        : { deletedApplications: 2, result: 'DELETED' }
    const response = { ok: true, status: 200, data }
    callback?.(response)
    return callback ? () => undefined : Promise.resolve(response)
  },
}))

const confirm = async (action: string) => {
  const question = await screen.findByRole('alertdialog')
  await userEvent.click(within(question).getByRole('button', { name: action }))
}

const openPreview = async () => {
  render(<AdminPage />)
  await userEvent.type(screen.getByRole('searchbox'), 'ada')
  await userEvent.click(screen.getByRole('button', { name: 'Search' }))
  await userEvent.click(await screen.findByRole('button', { name: /Ada Test/ }))
}

beforeEach(() => {
  vi.clearAllMocks()
  preview.current = { canBeFullyDeleted: true, isResearchGroupHead: false }
})

test('deletes expired applications only after a question', async () => {
  render(<AdminPage />)
  await userEvent.click(screen.getByRole('button', { name: 'Delete expired applications' }))
  expect(requests).not.toHaveBeenCalled()

  await confirm('Delete expired applications')
  await waitFor(() =>
    expect(showSimpleSuccess).toHaveBeenCalledWith('Deleted 2 expired rejected applications'),
  )
})

test('deletes a user only after the consequences and a question', async () => {
  await openPreview()
  await userEvent.click(await screen.findByRole('button', { name: 'Delete user' }))
  expect(requests).not.toHaveBeenCalledWith('DELETE', expect.anything())

  await confirm('Delete user')
  await waitFor(() => expect(requests).toHaveBeenCalledWith('DELETE', '/v2/user-deletion/u1'))
})

test('does not delete the head of a research group', async () => {
  preview.current = { canBeFullyDeleted: false, isResearchGroupHead: true }
  await openPreview()
  expect(await screen.findByText(/research group head/)).toBeVisible()
  expect(screen.getByRole('button', { name: 'Delete user' })).toBeDisabled()
})
