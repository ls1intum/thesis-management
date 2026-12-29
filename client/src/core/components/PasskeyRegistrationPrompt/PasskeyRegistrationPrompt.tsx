import { FingerprintIcon, LightningIcon, ShieldCheckIcon } from '@phosphor-icons/react'
import { Button, Tag } from '@tumaet/ui-react'
import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { KeycloakLoginRequiredError } from '@/core/auth/KeycloakLoginRequiredError'
import { useAuthenticationContext } from '@/core/hooks/authentication'
import {
  getPasskeyErrorMessage,
  isPasskeyCancellationError,
  isPasskeyCredential,
} from '@/core/utils/passkey'
import { showSimpleError, showSimpleSuccess } from '@/core/utils/notification'
import { GLOBAL_CONFIG } from '@/core/config/global'
import { usePromptSlot } from '@/core/hooks/prompt-slot'
import { CheckboxField } from '@/core/ui/CheckboxField'
import { Modal, ModalBody } from '@/core/ui/Modal'
import classes from './PasskeyRegistrationPrompt.module.css'

const NEVER_ASK_AGAIN_STORAGE_KEY = 'passkey_prompt_never_ask_again'
const MAYBE_LATER_STORAGE_KEY = 'passkey_prompt_maybe_later'
const DISABLE_PROMPT_STORAGE_KEY = 'passkey_prompt_disabled'

const getTodayStorageValue = () => {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')

  return `${now.getFullYear()}-${month}-${day}`
}

const shouldSkipPromptForStorageKeys = (
  perUserNeverAskAgainStorageKey: string | undefined,
  perUserMaybeLaterStorageKey: string | undefined,
) => {
  if (typeof window === 'undefined') {
    return false
  }

  if (localStorage.getItem(DISABLE_PROMPT_STORAGE_KEY) === 'true') {
    return true
  }

  if (!perUserNeverAskAgainStorageKey) {
    return false
  }

  if (localStorage.getItem(perUserNeverAskAgainStorageKey) === 'true') {
    return true
  }

  if (!perUserMaybeLaterStorageKey) {
    return false
  }

  return localStorage.getItem(perUserMaybeLaterStorageKey) === getTodayStorageValue()
}

const PasskeyRegistrationPrompt = () => {
  const auth = useAuthenticationContext()
  const { isAuthenticated, isPasskeySupported, listCredentials, registerPasskey, user } = auth
  const location = useLocation()
  const promptApps = GLOBAL_CONFIG.passkey_prompt_apps
  const [isOpen, setIsOpen] = useState(false)
  const hasPromptSlot = usePromptSlot('passkey', isOpen)
  const [isRegistering, setIsRegistering] = useState(false)
  const [neverAskAgain, setNeverAskAgain] = useState(false)
  const checkedUserIdRef = useRef<string | undefined>(undefined)
  const checkingUserIdRef = useRef<string | undefined>(undefined)
  const listCredentialsRef = useRef(listCredentials)

  const userId = user?.userId
  const perUserNeverAskAgainStorageKey = userId
    ? `${NEVER_ASK_AGAIN_STORAGE_KEY}_${userId}`
    : undefined
  const perUserMaybeLaterStorageKey = userId ? `${MAYBE_LATER_STORAGE_KEY}_${userId}` : undefined
  const [shouldSkipPrompt, setShouldSkipPrompt] = useState(() =>
    shouldSkipPromptForStorageKeys(perUserNeverAskAgainStorageKey, perUserMaybeLaterStorageKey),
  )

  useEffect(() => {
    setShouldSkipPrompt(
      shouldSkipPromptForStorageKeys(perUserNeverAskAgainStorageKey, perUserMaybeLaterStorageKey),
    )
  }, [perUserMaybeLaterStorageKey, perUserNeverAskAgainStorageKey])

  useEffect(() => {
    listCredentialsRef.current = listCredentials
  }, [listCredentials])

  useEffect(() => {
    if (!isAuthenticated) {
      checkedUserIdRef.current = undefined
      checkingUserIdRef.current = undefined
      setIsOpen(false)
      setNeverAskAgain(false)
    }
  }, [isAuthenticated])

  useEffect(() => {
    if (!isAuthenticated || !userId || location.pathname === '/logout') {
      return
    }

    if (
      !isPasskeySupported ||
      shouldSkipPrompt ||
      checkedUserIdRef.current === userId ||
      checkingUserIdRef.current === userId
    ) {
      return
    }

    let isMounted = true
    checkingUserIdRef.current = userId

    const checkForPasskeys = async () => {
      try {
        const allCredentials = await listCredentialsRef.current()
        const hasPasskey = allCredentials.some(isPasskeyCredential)

        if (isMounted) {
          checkedUserIdRef.current = userId
        }

        if (!hasPasskey && isMounted) {
          setNeverAskAgain(false)
          setIsOpen(true)
        }
      } catch (error) {
        console.error('Failed to fetch passkey credentials for login prompt', error)
      } finally {
        if (checkingUserIdRef.current === userId) {
          checkingUserIdRef.current = undefined
        }
      }
    }

    void checkForPasskeys()

    return () => {
      isMounted = false
    }
  }, [isAuthenticated, isPasskeySupported, location.pathname, shouldSkipPrompt, userId])

  const persistPromptDismissal = () => {
    if (neverAskAgain && perUserNeverAskAgainStorageKey) {
      localStorage.setItem(perUserNeverAskAgainStorageKey, 'true')
      setShouldSkipPrompt(true)
      return
    }

    if (perUserMaybeLaterStorageKey) {
      localStorage.setItem(perUserMaybeLaterStorageKey, getTodayStorageValue())
      setShouldSkipPrompt(true)
    }
  }

  const closeModal = () => {
    persistPromptDismissal()
    setIsOpen(false)
  }

  const onRegisterPasskey = async () => {
    setIsRegistering(true)
    try {
      await registerPasskey()
      showSimpleSuccess('Passkey registered successfully')
      setIsOpen(false)
    } catch (error) {
      if (isPasskeyCancellationError(error)) {
        return
      }
      if (error instanceof KeycloakLoginRequiredError) {
        showSimpleError(
          'Your university login has expired. You can log in again and register a passkey under “Account” in the settings.',
        )
        setIsOpen(false)
        return
      }
      showSimpleError(await getPasskeyErrorMessage(error, undefined, 'register'))
    } finally {
      setIsRegistering(false)
    }
  }

  if (!isPasskeySupported) {
    return null
  }

  return (
    <Modal
      opened={isOpen && hasPromptSlot}
      onClose={closeModal}
      title='Register a passkey'
      busy={isRegistering}
    >
      <ModalBody
        actions={
          <>
            <Button
              variant='outlined'
              severity='secondary'
              onClick={closeModal}
              disabled={isRegistering}
            >
              Maybe later
            </Button>
            <Button onClick={() => void onRegisterPasskey()} loading={isRegistering}>
              Register passkey
            </Button>
          </>
        }
      >
        <div className={classes.intro}>
          <FingerprintIcon size={48} weight='duotone' className={classes.icon} />
          <p>
            {promptApps.length > 0
              ? 'One passkey for fast, secure sign-in across multiple apps.'
              : 'Use a passkey for fast, secure sign-in.'}{' '}
            It is offered by{' '}
            <a href={GLOBAL_CONFIG.chair_url} target='_blank' rel='noreferrer'>
              {GLOBAL_CONFIG.chair_name}
            </a>
            .
          </p>
        </div>
        {promptApps.length > 0 && (
          <ul className={classes.apps} aria-label='Apps that accept the passkey'>
            {promptApps.map((appName) => (
              <li key={appName}>
                <Tag severity='info'>{appName}</Tag>
              </li>
            ))}
          </ul>
        )}
        <ul className={classes.benefits}>
          <li>
            <LightningIcon size={20} />
            <span>
              <strong>Faster:</strong> your device recognizes you, so there is no login page to fill
              in.
            </span>
          </li>
          <li>
            <ShieldCheckIcon size={20} />
            <span>
              <strong>More secure than a password:</strong> it is bound to your device and cannot be
              phished.
            </span>
          </li>
        </ul>
        <CheckboxField
          label='Never ask again'
          checked={neverAskAgain}
          onChange={setNeverAskAgain}
          disabled={isRegistering}
        />
      </ModalBody>
    </Modal>
  )
}

export default PasskeyRegistrationPrompt
