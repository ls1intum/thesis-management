import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { MemoryRouter, useLocation } from 'react-router'
import { render, screen, userEvent, waitFor, within } from '@/../test/render'
import AuthenticatedArea from '@/app/layout/AuthenticatedArea/AuthenticatedArea'
import PublicArea from '@/app/layout/PublicArea/PublicArea'
import { AuthenticationContext } from '@/core/providers/AuthenticationContext/context'
import type { IAuthenticationContext } from '@/core/providers/AuthenticationContext/context'
import type { IUser } from '@/core/user/requests/responses/user'

vi.mock('@/core/user/components/ProfilePicturePrompt/ProfilePicturePrompt', () => ({
  default: () => null,
}))

const createUser = (groups: string[]): IUser =>
  ({ userId: 'user-1', firstName: 'Ada', lastName: 'Lovelace', groups }) as unknown as IUser

const signedIn = (...groups: string[]): Partial<IAuthenticationContext> => ({
  isAuthenticated: true,
  user: createUser(groups),
})

const Address = () => <output aria-label='Address'>{useLocation().pathname}</output>

const renderArea = (
  area: React.ReactElement,
  context: Partial<IAuthenticationContext> = {},
  path = '/dashboard',
) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <AuthenticationContext
        value={
          {
            isReady: true,
            isAuthenticated: false,
            isPasskeySupported: false,
            researchGroups: [],
            login: vi.fn(() => new Promise<void>(() => {})),
            loginWithPasskey: vi.fn(() => Promise.resolve()),
            ...context,
          } as unknown as IAuthenticationContext
        }
      >
        {area}
        <Address />
      </AuthenticationContext>
    </MemoryRouter>,
  )

const navigation = () => screen.getByRole('navigation', { name: 'Main' })
const entries = () =>
  within(navigation())
    .getAllByRole('link')
    .map((link) => link.textContent)

beforeEach(() => localStorage.clear())

afterEach(() => {
  vi.useRealTimers()
  localStorage.clear()
})

describe('Navigation', () => {
  test('shows a student the pages for students', () => {
    renderArea(<AuthenticatedArea>Page</AuthenticatedArea>, signedIn('student'))
    expect(entries()).toEqual(['Dashboard', 'Submit application', 'Browse theses'])
  })

  test('shows presentations to members of a research group', () => {
    renderArea(<AuthenticatedArea>Page</AuthenticatedArea>, {
      ...signedIn('student'),
      researchGroups: [{ id: 'group-1' }],
    } as unknown as IAuthenticationContext)
    expect(entries()).toContain('Presentations')
  })

  test.each([
    ['presentations', { presentationsEnabled: false }, 'Presentations', 'Interviews'],
    ['interviews', { interviewsEnabled: false }, 'Interviews', 'Presentations'],
  ])('leaves out %s if the group turned them off', (_, features, hidden, shown) => {
    renderArea(<AuthenticatedArea>Page</AuthenticatedArea>, {
      ...signedIn('advisor'),
      researchGroups: [{ id: 'group-1', ...features }],
    } as unknown as IAuthenticationContext)
    expect(entries()).not.toContain(hidden)
    expect(entries()).toContain(shown)
  })

  test('shows a supervisor who manages the group its settings', () => {
    renderArea(<AuthenticatedArea>Page</AuthenticatedArea>, {
      isAuthenticated: true,
      user: {
        ...createUser(['advisor', 'group-admin']),
        researchGroupId: 'group-1',
      },
    })
    expect(entries()).toEqual([
      'Dashboard',
      'Review applications',
      'Manage topics',
      'Browse theses',
      'Theses overview',
      'Interviews',
      'Group settings',
    ])
    expect(within(navigation()).getByRole('link', { name: 'Group settings' })).toHaveAttribute(
      'href',
      '/research-groups/group-1',
    )
  })

  test('shows an administrator the administration', () => {
    renderArea(<AuthenticatedArea>Page</AuthenticatedArea>, signedIn('admin'))
    expect(entries().slice(-5)).toEqual([
      'Interviews',
      'Research groups',
      'Organization',
      'Administration',
      'Dependencies',
    ])
  })

  test.each([
    ['/admin', 'Administration'],
    ['/admin/dependencies', 'Dependencies'],
    ['/theses/thesis-1', 'Browse theses'],
  ])('marks only the page that is open: %s', (path, name) => {
    renderArea(<AuthenticatedArea>Page</AuthenticatedArea>, signedIn('admin'), path)
    const current = within(navigation())
      .getAllByRole('link')
      .filter((link) => link.hasAttribute('aria-current'))
    expect(current.map((link) => link.textContent)).toEqual([name])
    expect(current[0]).toHaveAttribute('aria-current', 'page')
  })

  test('marks only the own group settings, not the list of all groups, for an administrator', () => {
    renderArea(
      <AuthenticatedArea>Page</AuthenticatedArea>,
      {
        isAuthenticated: true,
        user: { ...createUser(['admin', 'group-admin']), researchGroupId: 'group-1' },
      },
      '/research-groups/group-1',
    )
    expect(
      within(navigation())
        .getAllByRole('link', { current: 'page' })
        .map((link) => link.textContent),
    ).toEqual(['Group settings'])
  })

  test('keeps the names of the pages when it is collapsed, and stays collapsed', async () => {
    const { unmount } = renderArea(<AuthenticatedArea>Page</AuthenticatedArea>, signedIn('student'))
    await userEvent.click(screen.getByRole('button', { name: 'Collapse navigation' }))
    expect(within(navigation()).getByRole('link', { name: 'Dashboard' })).toBeInTheDocument()
    unmount()

    renderArea(<AuthenticatedArea>Page</AuthenticatedArea>, signedIn('student'))
    await userEvent.click(screen.getByRole('button', { name: 'Expand navigation' }))
    expect(screen.getByRole('button', { name: 'Collapse navigation' })).toBeInTheDocument()
  })

  test('opens as a drawer on phones and closes with the choice of a page', async () => {
    renderArea(<AuthenticatedArea>Page</AuthenticatedArea>, signedIn('student'))
    // The button is only visible on narrow screens
    await userEvent.click(screen.getByLabelText('Open navigation'))
    const drawer = await screen.findByRole('dialog', { name: 'Navigation' })
    await userEvent.click(within(drawer).getByRole('link', { name: 'Browse theses' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(screen.getByLabelText('Address')).toHaveTextContent('/theses')
  })
})

describe('AuthenticatedArea', () => {
  test('explains that a page needs another role instead of showing it', () => {
    renderArea(
      <AuthenticatedArea requiredGroups={['admin']}>Secret page</AuthenticatedArea>,
      signedIn('student'),
    )
    expect(
      screen.getByRole('heading', { name: 'You do not have access to this page' }),
    ).toBeVisible()
    expect(screen.queryByText('Secret page')).toBeNull()
  })

  test('shows the page to a member of a required group', () => {
    renderArea(
      <AuthenticatedArea requiredGroups={['admin', 'advisor']}>Secret page</AuthenticatedArea>,
      signedIn('advisor'),
    )
    expect(screen.getByRole('main')).toHaveTextContent('Secret page')
  })

  test('offers another try when nobody could be signed in', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    renderArea(<AuthenticatedArea>Page</AuthenticatedArea>, {
      login: vi.fn(() => Promise.reject(new Error('down'))),
    })
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument()
    expect(screen.getByRole('main')).not.toHaveTextContent('Page')
  })
})

describe('Header', () => {
  test('leads to the dashboard, also where only the logo is shown', () => {
    renderArea(<AuthenticatedArea>Page</AuthenticatedArea>, signedIn('student'))
    expect(screen.getByRole('link', { name: 'Thesis Management' })).toHaveAttribute(
      'href',
      '/dashboard',
    )
  })

  test('leads to settings and log out from the account menu, which closes', async () => {
    renderArea(<AuthenticatedArea>Page</AuthenticatedArea>, signedIn('student'))
    await userEvent.click(screen.getByRole('button', { name: 'Your account' }))
    expect(await screen.findByRole('menuitem', { name: 'Log out' })).toHaveAttribute(
      'href',
      '/logout',
    )
    expect(screen.getByRole('menu')).toHaveTextContent('Ada Lovelace')
    await userEvent.click(screen.getByRole('menuitem', { name: 'Settings' }))
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
    expect(screen.getByLabelText('Address')).toHaveTextContent('/settings')
  })

  test('offers to log in on public pages, and the dashboard to users who are signed in', async () => {
    const login = vi.fn(() => Promise.resolve())
    const { unmount } = renderArea(<PublicArea>Topics</PublicArea>, { login }, '/')
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }))
    expect(login).toHaveBeenCalledWith('/dashboard')
    expect(screen.queryByRole('button', { name: 'Passkey' })).toBeNull()
    unmount()

    renderArea(<PublicArea>Topics</PublicArea>, signedIn('student'), '/')
    expect(screen.queryByRole('button', { name: 'Log in' })).toBeNull()
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/dashboard')
  })

  test('hides the log in buttons where they are not wanted', () => {
    renderArea(<PublicArea hideUnauthenticatedActions>Topics</PublicArea>)
    expect(screen.queryByRole('button', { name: 'Log in' })).toBeNull()
  })
})

describe('Log in dialog', () => {
  const renderDialog = (context: Partial<IAuthenticationContext> = {}) =>
    renderArea(
      <AuthenticatedArea>Page</AuthenticatedArea>,
      { isPasskeySupported: true, ...context },
      '/theses/thesis-1',
    )

  test('comes back to the page that was asked for', async () => {
    const login = vi.fn(() => Promise.resolve())
    renderDialog({ login })
    const dialog = await screen.findByRole('dialog', { name: 'Log in' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Log in' }))
    expect(login).toHaveBeenCalledWith('/theses/thesis-1')
  })

  test('leads to the start page when it is closed', async () => {
    renderDialog()
    await screen.findByRole('dialog', { name: 'Log in' })
    await userEvent.keyboard('{Escape}')
    await waitFor(() =>
      expect(screen.getByLabelText('Address', { selector: 'output' }).textContent).toBe('/'),
    )
  })

  test('stays open while the passkey is asked for', async () => {
    renderDialog({ loginWithPasskey: vi.fn(() => new Promise<void>(() => {})) })
    const dialog = await screen.findByRole('dialog', { name: 'Log in' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Passkey' }))
    await userEvent.keyboard('{Escape}')
    expect(screen.getByRole('dialog', { name: 'Log in' })).toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: 'Close' })).toBeNull()
    expect(within(dialog).getByRole('button', { name: 'Log in' })).toBeDisabled()
  })
})
