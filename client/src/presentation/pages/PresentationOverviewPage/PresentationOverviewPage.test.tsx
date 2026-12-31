import { beforeEach, describe, expect, test, vi } from 'vitest'
import { render, screen, userEvent } from '@/../test/render'
import PresentationOverviewPage from './PresentationOverviewPage'

const doRequest = vi.hoisted(() => vi.fn())

vi.mock('@/core/requests/request', () => ({ doRequest }))
vi.mock('@/core/utils/notification', () => ({ showSimpleError: vi.fn() }))
vi.mock('@/core/hooks/authentication', () => ({
  useAuthenticationContext: () => ({ researchGroups }),
}))

const GROUPS: {
  id: string
  name: string
  abbreviation: string
  presentationsEnabled?: boolean
}[] = [
  { id: 'group-1', name: 'Software', abbreviation: 'SE' },
  { id: 'group-2', name: 'Hardware', abbreviation: 'HW' },
]

let researchGroups: typeof GROUPS
let isServerDown: boolean

describe('PresentationOverviewPage', () => {
  beforeEach(() => {
    isServerDown = true
    doRequest.mockImplementation(
      (_url: string, _options: object, done: (response: object) => void) => {
        done(isServerDown ? { ok: false, status: 500 } : { ok: true, data: {} })
        return () => undefined
      },
    )
  })

  test.each([
    ['of a group', GROUPS],
    ['of all groups', []],
  ])('says that the presentations %s could not be loaded and tries again', async (_, groups) => {
    researchGroups = groups
    render(<PresentationOverviewPage />)
    expect(screen.getByText('The presentations could not be loaded')).toBeVisible()
    expect(screen.queryByText('Loading presentations')).not.toBeInTheDocument()

    isServerDown = false
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(screen.getByText('No presentations planned')).toBeVisible()
  })

  test('loads the presentations of another group after a failure', async () => {
    researchGroups = GROUPS
    render(<PresentationOverviewPage />)
    isServerDown = false
    await userEvent.click(screen.getByRole('tab', { name: 'Hardware' }))
    expect(screen.getByText('No presentations planned')).toBeVisible()
  })

  test('leaves out groups that have no presentations', () => {
    isServerDown = false
    researchGroups = [{ ...GROUPS[0], presentationsEnabled: false }, GROUPS[1]]
    render(<PresentationOverviewPage />)
    expect(screen.queryByRole('tab')).not.toBeInTheDocument()
    expect(doRequest.mock.lastCall?.[1].params).toMatchObject({ researchGroupId: 'group-2' })
  })
})
