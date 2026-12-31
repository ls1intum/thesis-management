import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { KeyIcon, ListIcon, NewspaperClippingIcon } from '@phosphor-icons/react'
import { Button, buttonAttributes, Skeleton } from '@tumaet/ui-react'
import { ColorSchemeToggleButton } from '@/core/components/ColorSchemeToggleButton/ColorSchemeToggleButton'
import AccountMenu from '@/core/components/Header/AccountMenu'
import Logo from '@/core/components/Logo/Logo'
import { useAuthenticationContext } from '@/core/hooks/authentication'
import { Modal, ModalBody } from '@/core/ui/Modal'
import { showSimpleError } from '@/core/utils/notification'
import { getPasskeyErrorMessage, isPasskeyCancellationError } from '@/core/utils/passkey'
import classes from './Header.module.css'

interface HeaderProps {
  authenticatedArea: boolean
  /** Opens the navigation on screens that are too narrow to show it next to the page. */
  openNavigation?: () => void
  openLoginDialog?: boolean
  hideUnauthenticatedActions?: boolean
}

const dashboardButton = buttonAttributes({ variant: 'outlined', severity: 'secondary' })

const Header = ({
  authenticatedArea,
  openNavigation,
  openLoginDialog = false,
  hideUnauthenticatedActions = false,
}: HeaderProps) => {
  const context = useAuthenticationContext()
  const [isPasskeyLoading, setIsPasskeyLoading] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()

  const loginRedirectTarget = authenticatedArea
    ? `${location.pathname}${location.search}${location.hash}`
    : '/dashboard'
  const isLoginDialogOpen =
    context.isReady &&
    openLoginDialog &&
    !context.isAuthenticated &&
    context.isPasskeySupported === true

  const onPasskeyLogin = async () => {
    setIsPasskeyLoading(true)
    try {
      await context.loginWithPasskey()
      void navigate('/dashboard', { replace: true })
    } catch (error) {
      if (isPasskeyCancellationError(error)) {
        return
      }
      showSimpleError(await getPasskeyErrorMessage(error, undefined, 'login'))
    } finally {
      setIsPasskeyLoading(false)
    }
  }

  const loginButtons = (
    <>
      {context.isPasskeySupported && (
        <Button
          variant='outlined'
          icon={<KeyIcon />}
          onClick={() => void onPasskeyLogin()}
          loading={isPasskeyLoading}
        >
          Passkey
        </Button>
      )}
      <Button
        onClick={() => void context.login(loginRedirectTarget)}
        disabled={isLoginDialogOpen && isPasskeyLoading}
      >
        Log in
      </Button>
    </>
  )

  return (
    <div className={classes.header}>
      {/* A real link, so that the browser offers "Open in new tab" and "Copy link" */}
      <Link to={authenticatedArea ? '/dashboard' : '/'} className={classes.brand}>
        <Logo size={36} />
        <span className={classes.name}>Thesis Management</span>
      </Link>

      <div className={classes.actions}>
        <ColorSchemeToggleButton />
        {!authenticatedArea && context.isAuthenticated && (
          <Link
            to='/dashboard'
            {...dashboardButton}
            className={`${dashboardButton.className} ${classes.dashboard}`}
          >
            <NewspaperClippingIcon size={16} />
            Dashboard
          </Link>
        )}
        {context.isAuthenticated ? (
          context.user ? (
            <AccountMenu user={context.user} withDashboard={!authenticatedArea} />
          ) : (
            <Skeleton shape='circle' width='2rem' height='2rem' />
          )
        ) : (
          !hideUnauthenticatedActions && loginButtons
        )}
        {openNavigation && context.isAuthenticated && (
          <Button
            variant='text'
            severity='secondary'
            className={classes.menu}
            icon={<ListIcon size={20} />}
            aria-label='Open navigation'
            onClick={openNavigation}
          />
        )}
      </div>

      <Modal
        title='Log in'
        opened={isLoginDialogOpen}
        onClose={() => void navigate('/', { replace: true })}
        busy={isPasskeyLoading}
        closeOnOutsideClick={false}
      >
        <ModalBody>
          <p>Choose how you want to log in.</p>
          <div className={classes.loginChoices}>{loginButtons}</div>
        </ModalBody>
      </Modal>
    </div>
  )
}

export default Header
