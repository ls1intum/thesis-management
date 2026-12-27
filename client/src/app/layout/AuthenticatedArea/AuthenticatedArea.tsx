import type { PropsWithChildren } from 'react'
import { Suspense, useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { CaretDoubleLeftIcon, CaretDoubleRightIcon, LockIcon } from '@phosphor-icons/react'
import {
  Button,
  Drawer,
  DrawerBackdrop,
  DrawerClose,
  DrawerPopup,
  DrawerPortal,
  DrawerTitle,
  EmptyState,
} from '@tumaet/ui-react'
import Navigation from '@/app/layout/Navigation/Navigation'
import PageLayout from '@/app/layout/PageLayout/PageLayout'
import Header from '@/core/components/Header/Header'
import PageLoader from '@/core/components/PageLoader/PageLoader'
import { useAuthenticationContext, useHasGroupAccess } from '@/core/hooks/authentication'
import { useLocalStorage } from '@/core/hooks/local-storage'
import uiClasses from '@/core/ui/ui.module.css'
import ProfilePicturePrompt from '@/core/user/components/ProfilePicturePrompt/ProfilePicturePrompt'
import classes from './AuthenticatedArea.module.css'

export interface IAuthenticatedAreaProps {
  /** Shows only the icons of the navigation, for pages that need the width. */
  collapseNavigation?: boolean
  requiredGroups?: string[]
  /** The page is as high as the window and scrolls its parts by itself. */
  handleScrollInView?: boolean
}

const AuthenticatedArea = (props: PropsWithChildren<IAuthenticatedAreaProps>) => {
  const { children, collapseNavigation = false, requiredGroups, handleScrollInView } = props

  const [drawerOpened, setDrawerOpened] = useState(false)
  const [minimized, setMinimized] = useLocalStorage<boolean>('navigation_minimized', {
    usingJson: true,
  })
  const collapsed = collapseNavigation || Boolean(minimized)

  const location = useLocation()

  const auth = useAuthenticationContext()
  const isAuthenticated = auth.isAuthenticated
  const isPasskeySupported = auth.isPasskeySupported
  const login = auth.login
  const hasRequiredGroup = useHasGroupAccess(...(requiredGroups ?? []))
  const hasTriggeredFallbackLogin = useRef(false)
  // The fallback login only returns without leaving the page when no login was possible (Keycloak is down, or the
  // server refused the login): say so instead of showing a loader that never ends.
  const [loginFailed, setLoginFailed] = useState(false)
  const loginFailedTimer = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => () => clearTimeout(loginFailedTimer.current), [])

  const isWaitingForPasskeyProbe =
    !isAuthenticated && isPasskeySupported === undefined && location.pathname !== '/logout'

  useEffect(() => {
    if (isPasskeySupported === undefined) {
      return
    }

    if (isAuthenticated || isPasskeySupported) {
      hasTriggeredFallbackLogin.current = false
      return
    }

    if (location.pathname === '/logout' || hasTriggeredFallbackLogin.current) {
      return
    }

    hasTriggeredFallbackLogin.current = true
    void login(`${location.pathname}${location.search}${location.hash}`)
      // a redirect to the login page unloads the page; only when it did not, the user needs an explanation
      .then(() => {
        loginFailedTimer.current = setTimeout(() => setLoginFailed(true), 3000)
      })
      .catch((error) => {
        console.error('Fallback login failed', error)
        hasTriggeredFallbackLogin.current = false
        setLoginFailed(true)
      })
  }, [
    isAuthenticated,
    isPasskeySupported,
    login,
    location.hash,
    location.pathname,
    location.search,
  ])

  const page = () => {
    if (isWaitingForPasskeyProbe) {
      return <PageLoader />
    }
    if (auth.user) {
      return !requiredGroups || hasRequiredGroup ? (
        <Suspense fallback={<PageLoader />}>{children}</Suspense>
      ) : (
        <div className={uiClasses.pageState}>
          <EmptyState
            variant='plain'
            icon={<LockIcon />}
            title='You do not have access to this page'
            description='It is only available to users with another role.'
          />
        </div>
      )
    }
    if (loginFailed && !isAuthenticated) {
      return (
        <div className={uiClasses.pageState}>
          <EmptyState
            variant='plain'
            title='You could not be signed in right now'
            description='Please try again in a moment.'
            actions={<Button onClick={() => window.location.reload()}>Try again</Button>}
          />
        </div>
      )
    }
    return <PageLoader />
  }

  return (
    <PageLayout
      fillWindow={handleScrollInView}
      header={
        <Header
          authenticatedArea
          openNavigation={() => setDrawerOpened(true)}
          openLoginDialog={
            !isAuthenticated && isPasskeySupported === true && location.pathname !== '/logout'
          }
        />
      }
      navigation={
        <aside
          className={`tumaet-ui-root ${classes.sidebar}`}
          data-collapsed={collapsed || undefined}
        >
          <Navigation collapsed={collapsed} />
          {!collapseNavigation && (
            <Button
              variant='text'
              severity='secondary'
              className={classes.collapse}
              icon={collapsed ? <CaretDoubleRightIcon /> : <CaretDoubleLeftIcon />}
              aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}
              onClick={() => setMinimized(!collapsed)}
            />
          )}
        </aside>
      }
    >
      <ProfilePicturePrompt />
      <Drawer open={drawerOpened} onOpenChange={setDrawerOpened} swipeDirection='left'>
        <DrawerPortal>
          <DrawerBackdrop />
          <DrawerPopup>
            <div className='tumaet-ui-drawer-header'>
              <DrawerTitle>Navigation</DrawerTitle>
              <DrawerClose />
            </div>
            <div className={`tumaet-ui-drawer-content ${classes.drawer}`}>
              <Navigation onNavigate={() => setDrawerOpened(false)} />
            </div>
          </DrawerPopup>
        </DrawerPortal>
      </Drawer>
      {page()}
    </PageLayout>
  )
}

export default AuthenticatedArea
