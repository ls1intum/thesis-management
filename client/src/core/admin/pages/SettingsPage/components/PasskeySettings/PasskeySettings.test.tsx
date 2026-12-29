import { beforeEach, expect, test, vi } from 'vitest'
import { render, screen, userEvent } from '@/../test/render'
import { KeycloakLoginRequiredError } from '@/core/auth/KeycloakLoginRequiredError'
import { showSimpleError } from '@/core/utils/notification'
import PasskeySettings from './PasskeySettings'

const auth = vi.hoisted(() => ({
  isPasskeySupported: true,
  listCredentials: vi.fn(),
  registerPasskey: vi.fn(),
  deleteCredential: vi.fn(),
  renewLogin: vi.fn(() => Promise.resolve()),
}))
vi.mock('@/core/hooks/authentication', () => ({ useAuthenticationContext: () => auth }))
vi.mock('@/core/utils/notification', () => ({
  showSimpleError: vi.fn(),
  showSimpleSuccess: vi.fn(),
}))

beforeEach(() => vi.clearAllMocks())

test('Asks for a new login if the one of Keycloak has expired', async () => {
  auth.listCredentials.mockRejectedValue(new KeycloakLoginRequiredError())
  render(<PasskeySettings />)

  expect(await screen.findByText('Log in again to manage your passkeys.')).toBeVisible()
  expect(showSimpleError).not.toHaveBeenCalled()
  expect(screen.queryByText('No passkeys registered yet.')).not.toBeInTheDocument()

  await userEvent.click(screen.getByRole('button', { name: 'Log in again' }))
  expect(auth.renewLogin).toHaveBeenCalledOnce()
})

test('Says so when the new login cannot be started', async () => {
  auth.listCredentials.mockRejectedValue(new KeycloakLoginRequiredError())
  auth.renewLogin.mockRejectedValueOnce(new Error('Storage is not available'))
  render(<PasskeySettings />)

  await userEvent.click(await screen.findByRole('button', { name: 'Log in again' }))
  expect(showSimpleError).toHaveBeenCalledWith(
    'The login could not be started. Please try again later.',
  )
})

test('Does not claim that there are no passkeys if they could not be loaded', async () => {
  auth.listCredentials.mockRejectedValueOnce(new Error('Your passkeys could not be loaded.'))
  auth.listCredentials.mockResolvedValueOnce([])
  render(<PasskeySettings />)

  const retry = await screen.findByRole('button', { name: 'Try again' })
  expect(showSimpleError).toHaveBeenCalledWith('Your passkeys could not be loaded.')
  expect(screen.queryByText('No passkeys registered yet.')).not.toBeInTheDocument()

  await userEvent.click(retry)
  expect(await screen.findByText('No passkeys registered yet.')).toBeVisible()
})

test('Asks for a new login if the one of Keycloak expired before a passkey is registered', async () => {
  auth.listCredentials.mockResolvedValue([])
  auth.registerPasskey.mockRejectedValue(new KeycloakLoginRequiredError())
  render(<PasskeySettings />)

  await userEvent.click(await screen.findByRole('button', { name: 'Register passkey' }))
  expect(await screen.findByRole('button', { name: 'Log in again' })).toBeVisible()
  expect(showSimpleError).not.toHaveBeenCalled()
})

test('Asks for a new login if the one of Keycloak expired before a passkey is deleted', async () => {
  auth.listCredentials.mockResolvedValue([{ id: 'p1', type: 'webauthn', userLabel: 'Laptop' }])
  auth.deleteCredential.mockRejectedValue(new KeycloakLoginRequiredError())
  render(<PasskeySettings />)

  await userEvent.click(await screen.findByRole('button', { name: 'Delete passkey Laptop' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Delete passkey' }))
  expect(await screen.findByRole('button', { name: 'Log in again' })).toBeVisible()
})
