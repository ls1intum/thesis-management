import { beforeEach, describe, expect, test, vi } from 'vitest'
import { renderWithProviders, screen, userEvent } from '@/../test/render'
import ApplicationLimitSettings from '@/core/group/pages/ResearchGroupSettingPage/components/ApplicationLimitSettings'
import { doRequest } from '@/core/requests/request'

vi.mock('@/core/requests/request', () => ({ doRequest: vi.fn() }))
vi.mock('@/core/utils/notification', () => ({ showSimpleError: vi.fn() }))

describe('ApplicationLimitSettings', () => {
  beforeEach(() => {
    vi.mocked(doRequest).mockReset()
  })

  test('saves the limit with the current maximum when it is switched on', async () => {
    const user = userEvent.setup()
    const setApplicationLimitSettings = vi.fn()

    renderWithProviders(
      <ApplicationLimitSettings
        applicationLimitSettings={{ applicationLimitEnabled: false, maxOpenApplications: 3 }}
        setApplicationLimitSettings={setApplicationLimitSettings}
      />,
    )

    expect(screen.queryByText('Maximum Open Applications')).not.toBeInTheDocument()
    await user.click(screen.getByRole('switch', { name: 'Limit open applications per student' }))

    expect(setApplicationLimitSettings).toHaveBeenCalledWith({
      applicationLimitEnabled: true,
      maxOpenApplications: 3,
    })
    const [, options] = vi.mocked(doRequest).mock.calls[0]
    expect(options).toMatchObject({
      method: 'POST',
      data: { applicationLimitSettings: { applicationLimitEnabled: true, maxOpenApplications: 3 } },
    })
  })

  test('saves a new maximum but not an empty field', async () => {
    const user = userEvent.setup()

    renderWithProviders(
      <ApplicationLimitSettings
        applicationLimitSettings={{ applicationLimitEnabled: true, maxOpenApplications: 3 }}
        setApplicationLimitSettings={vi.fn()}
      />,
    )

    const input = screen.getByRole('textbox', { name: 'Maximum open applications per student' })
    await user.clear(input)
    expect(doRequest).not.toHaveBeenCalled()

    await user.type(input, '5')

    expect(doRequest).toHaveBeenCalledTimes(1)
    const [, options] = vi.mocked(doRequest).mock.calls[0]
    expect(options).toMatchObject({
      data: { applicationLimitSettings: { applicationLimitEnabled: true, maxOpenApplications: 5 } },
    })
  })
})
