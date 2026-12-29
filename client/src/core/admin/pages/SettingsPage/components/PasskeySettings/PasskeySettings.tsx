import { useCallback, useEffect, useState } from 'react'
import { Button } from '@tumaet/ui-react'
import { KeycloakLoginRequiredError } from '@/core/auth/KeycloakLoginRequiredError'
import ConfirmationButton from '@/core/components/ConfirmationButton/ConfirmationButton'
import { useAuthenticationContext } from '@/core/hooks/authentication'
import type { IKeycloakCredential } from '@/core/providers/AuthenticationContext/context'
import { Loading } from '@/core/ui/Loading'
import { LoadingFailed } from '@/core/ui/LoadingFailed'
import { Row } from '@/core/ui/Row'
import { Section } from '@/core/ui/Section'
import { Stack } from '@/core/ui/Stack'
import { formatDateTime } from '@/core/utils/format'
import { showSimpleError, showSimpleSuccess } from '@/core/utils/notification'
import {
  type PasskeyOperation,
  getPasskeyErrorMessage,
  isPasskeyCancellationError,
  isPasskeyCredential,
} from '@/core/utils/passkey'
import { Entry, EntryList } from '../EntryList'

const formatCreatedDate = (createdDate?: number) =>
  createdDate ? `Created ${formatDateTime(new Date(createdDate))}` : 'Creation time unknown'

const PasskeySettings = () => {
  const auth = useAuthenticationContext()
  const [isRegistering, setIsRegistering] = useState(false)
  const [credentials, setCredentials] = useState<IKeycloakCredential[]>([])
  const [isLoginRequired, setIsLoginRequired] = useState(false)
  const [hasFailed, setHasFailed] = useState(false)
  const [isLoadingCredentials, setIsLoadingCredentials] = useState(true)
  const [deletingCredentialId, setDeletingCredentialId] = useState<string>()

  const showProblem = useCallback(async (error: unknown, operation: PasskeyOperation) => {
    if (error instanceof KeycloakLoginRequiredError) {
      setIsLoginRequired(true)
      return
    }
    showSimpleError(await getPasskeyErrorMessage(error, undefined, operation))
  }, [])

  const loadPasskeyCredentials = useCallback(async () => {
    try {
      const allCredentials = await auth.listCredentials()
      const passkeys = allCredentials
        .filter(isPasskeyCredential)
        .sort((a, b) => (b.createdDate ?? 0) - (a.createdDate ?? 0))

      setCredentials(passkeys)
      setIsLoginRequired(false)
      setHasFailed(false)
    } catch (error) {
      setHasFailed(true)
      await showProblem(error, 'list')
    } finally {
      setIsLoadingCredentials(false)
    }
  }, [auth, showProblem])

  useEffect(() => {
    if (auth.isPasskeySupported) {
      void loadPasskeyCredentials()
    }
  }, [auth.isPasskeySupported, loadPasskeyCredentials])

  const onRetry = () => {
    setIsLoadingCredentials(true)
    void loadPasskeyCredentials()
  }

  const onRegisterPasskey = async () => {
    setIsRegistering(true)
    try {
      await auth.registerPasskey()
      showSimpleSuccess('Passkey registered. You can now use it to sign in.')
      await loadPasskeyCredentials()
    } catch (error) {
      if (!isPasskeyCancellationError(error)) {
        await showProblem(error, 'register')
      }
    } finally {
      setIsRegistering(false)
    }
  }

  const onDeleteCredential = async (credentialId: string) => {
    setDeletingCredentialId(credentialId)
    try {
      await auth.deleteCredential(credentialId)
      showSimpleSuccess('Passkey deleted')
      await loadPasskeyCredentials()
    } catch (error) {
      await showProblem(error, 'delete')
    } finally {
      setDeletingCredentialId(undefined)
    }
  }

  const onRenewLogin = async () => {
    try {
      await auth.renewLogin()
    } catch {
      showSimpleError('The login could not be started. Please try again later.')
    }
  }

  if (!auth.isPasskeySupported) {
    return null
  }

  if (isLoginRequired && !isLoadingCredentials) {
    return (
      <Section title='Passkeys'>
        <Stack>
          <p>Log in again to manage your passkeys.</p>
          <Row>
            <Button variant='outlined' severity='secondary' onClick={() => void onRenewLogin()}>
              Log in again
            </Button>
          </Row>
        </Stack>
      </Section>
    )
  }

  return (
    <Section title='Passkeys'>
      <Stack>
        <p>Register a passkey on this device for faster, more secure sign-in.</p>
        {isLoadingCredentials ? (
          <Loading>Loading passkeys</Loading>
        ) : hasFailed ? (
          <LoadingFailed
            title='Your passkeys could not be loaded'
            headingLevel={3}
            onRetry={onRetry}
          />
        ) : credentials.length === 0 ? (
          <p>No passkeys registered yet.</p>
        ) : (
          <EntryList label='Passkeys'>
            {credentials.map((credential) => {
              const name = credential.userLabel?.trim() || 'Unnamed passkey'
              return (
                <Entry
                  key={credential.id}
                  title={name}
                  details={formatCreatedDate(credential.createdDate)}
                  action={
                    <ConfirmationButton
                      confirmationTitle='Delete this passkey?'
                      confirmationText={`You can no longer sign in with “${name}”. Your university login keeps working.`}
                      confirmLabel='Delete passkey'
                      aria-label={`Delete passkey ${name}`}
                      size='small'
                      variant='outlined'
                      severity='danger'
                      loading={deletingCredentialId === credential.id}
                      onClick={() => onDeleteCredential(credential.id)}
                    >
                      Delete
                    </ConfirmationButton>
                  }
                />
              )
            })}
          </EntryList>
        )}
        <Row>
          <Button
            variant='outlined'
            severity='secondary'
            onClick={() => void onRegisterPasskey()}
            loading={isRegistering}
          >
            Register passkey
          </Button>
        </Row>
      </Stack>
    </Section>
  )
}

export default PasskeySettings
