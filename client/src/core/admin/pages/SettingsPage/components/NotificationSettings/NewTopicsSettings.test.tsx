import { beforeEach, expect, test, vi } from 'vitest'

const requestMock = vi.hoisted(() => ({ doRequest: vi.fn() }))
const notifyMock = vi.hoisted(() => ({ showSimpleError: vi.fn(), showSimpleSuccess: vi.fn() }))
const authMock = vi.hoisted(() => ({ useManagementAccess: vi.fn() }))

vi.mock('@/core/requests/request', () => requestMock)
vi.mock('@/core/utils/notification', () => notifyMock)
vi.mock('@/core/hooks/authentication', () => authMock)

import { act, render, screen, userEvent, waitFor } from '@/../test/render'
import { saveChanges } from '@/core/hooks/save-bar'
import { NewTopicsSettings } from './NewTopicsSettings'

type Respond = (response: { ok: boolean; status: number; data: unknown }) => void

let stored: { researchGroupIds?: string[]; thesisType?: string }
let saved: unknown[]

beforeEach(() => {
  vi.clearAllMocks()
  stored = {}
  saved = []
  authMock.useManagementAccess.mockReturnValue(false)
  requestMock.doRequest.mockImplementation(
    (url: string, options: { data?: unknown }, respond?: Respond) => {
      if (respond) {
        const data = url.endsWith('/light') ? [{ id: 'g1', name: 'Compilers' }] : stored
        respond({ ok: true, status: 200, data })
        return () => undefined
      }
      saved.push(options.data)
      return Promise.resolve({ ok: true, status: 200, data: options.data })
    },
  )
})

const newTopics = () => screen.getByRole('switch', { name: 'New topics' })
const save = () => act(() => saveChanges())

test('are off at first and need a research group', async () => {
  render(<NewTopicsSettings />)
  expect(newTopics()).not.toBeChecked()

  await userEvent.click(newTopics())
  await save()
  expect(screen.getByText('Choose at least one research group.')).toBeVisible()
  expect(saved).toEqual([])

  await userEvent.click(screen.getByRole('combobox', { name: /Research groups/ }))
  await userEvent.click(await screen.findByRole('option', { name: 'Compilers' }))
  await save()
  await waitFor(() => expect(saved).toEqual([{ researchGroupIds: ['g1'], thesisType: undefined }]))
})

test('stop when they are turned off', async () => {
  stored = { researchGroupIds: ['g1'], thesisType: 'MASTER' }
  render(<NewTopicsSettings />)
  expect(newTopics()).toBeChecked()
  expect(screen.getByRole('combobox', { name: 'Thesis type' })).toHaveTextContent('Master')

  await userEvent.click(newTopics())
  await save()
  expect(saved).toEqual([{ researchGroupIds: [], thesisType: 'MASTER' }])
})

test('are only shown to staff who get such emails', () => {
  authMock.useManagementAccess.mockReturnValue(true)
  const { unmount } = render(<NewTopicsSettings />)
  expect(screen.queryByRole('switch')).toBeNull()
  unmount()

  stored = { researchGroupIds: ['g1'] }
  render(<NewTopicsSettings />)
  expect(newTopics()).toBeChecked()
})
