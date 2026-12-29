import { beforeEach, expect, test, vi } from 'vitest'
import { render, screen, userEvent } from '@/../test/render'
import { KeycloakLoginRequiredError } from '@/core/auth/KeycloakLoginRequiredError'
import { showSimpleError } from '@/core/utils/notification'
import PasskeySettings from './PasskeySettings'

const auth = vi.hoisted(() => ({
  isPasskeySupported: true,
  listCredentials: vi.fn(),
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

test('Shows other problems as an error', async () => {
  auth.listCredentials.mockRejectedValue(new Error('Your passkeys could not be loaded.'))
  render(<PasskeySettings />)

  expect(await screen.findByText('No passkeys registered yet.')).toBeVisible()
  expect(showSimpleError).toHaveBeenCalledWith('Your passkeys could not be loaded.')
})
