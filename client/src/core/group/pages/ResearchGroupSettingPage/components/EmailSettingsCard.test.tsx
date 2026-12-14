import { beforeEach, describe, expect, test, vi } from 'vitest'
import { renderWithProviders, screen, userEvent } from '@/../test/render'
import EmailSettingsCard from '@/core/group/pages/ResearchGroupSettingPage/components/EmailSettingsCard'
import { doRequest } from '@/core/requests/request'

vi.mock('@/core/requests/request', () => ({ doRequest: vi.fn() }))
vi.mock('@/core/utils/notification', () => ({
  showSimpleError: vi.fn(),
  showSimpleSuccess: vi.fn(),
}))

const STORED_SIGNATURE = '<p>Kind regards,<br/>The Example Chair</p>'

describe('EmailSettingsCard', () => {
  beforeEach(() => {
    vi.mocked(doRequest).mockReset()
  })

  // The server replaces `emailSettings` as a unit. A save that leaves out the signature would
  // therefore clear the stored one.
  test('sends the stored email signature back when only the notification email changes', async () => {
    const user = userEvent.setup()

    renderWithProviders(
      <EmailSettingsCard
        researchgroupEmailSettings={{
          applicationNotificationEmail: 'old@example.edu',
          emailSignature: STORED_SIGNATURE,
        }}
        setResearchgroupEmailSettings={vi.fn()}
      />,
    )

    const input = screen.getByRole('textbox', { name: /notification email/ })
    await user.clear(input)
    await user.type(input, 'new@example.edu')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(doRequest).toHaveBeenCalledTimes(1)
    const [, options] = vi.mocked(doRequest).mock.calls[0]
    expect(options).toMatchObject({
      method: 'POST',
      data: {
        emailSettings: {
          applicationNotificationEmail: 'new@example.edu',
          emailSignature: STORED_SIGNATURE,
        },
      },
    })
  })

  test('sends no signature when none is stored', async () => {
    const user = userEvent.setup()

    renderWithProviders(
      <EmailSettingsCard
        researchgroupEmailSettings={{ applicationNotificationEmail: 'old@example.edu' }}
        setResearchgroupEmailSettings={vi.fn()}
      />,
    )

    const input = screen.getByRole('textbox', { name: /notification email/ })
    await user.clear(input)
    await user.type(input, 'new@example.edu')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    const [, options] = vi.mocked(doRequest).mock.calls[0]
    expect(options).toMatchObject({
      data: { emailSettings: { applicationNotificationEmail: 'new@example.edu' } },
    })
    expect(
      (options as { data: { emailSettings: { emailSignature?: unknown } } }).data.emailSettings
        .emailSignature ?? null,
    ).toBeNull()
  })

  test('saves an edited signature, trimmed, with its line breaks', async () => {
    const user = userEvent.setup()
    renderWithProviders(
      <EmailSettingsCard researchgroupEmailSettings={{}} setResearchgroupEmailSettings={vi.fn()} />,
    )

    const signature = screen.getByRole('textbox', { name: /Email signature/ })
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
    await user.type(signature, '  Kind regards,{Enter}Chair of Example Studies  ')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    const [, options] = vi.mocked(doRequest).mock.calls[0]
    expect(options).toMatchObject({
      data: { emailSettings: { emailSignature: 'Kind regards,\nChair of Example Studies' } },
    })
  })

  test('clearing the signature restores the default', async () => {
    const user = userEvent.setup()
    renderWithProviders(
      <EmailSettingsCard
        researchgroupEmailSettings={{ emailSignature: 'Kind regards' }}
        setResearchgroupEmailSettings={vi.fn()}
      />,
    )

    await user.clear(screen.getByRole('textbox', { name: /Email signature/ }))
    await user.click(screen.getByRole('button', { name: 'Save' }))

    const [, options] = vi.mocked(doRequest).mock.calls[0]
    expect(
      (options as { data: { emailSettings: { emailSignature: unknown } } }).data.emailSettings
        .emailSignature,
    ).toBeNull()
  })

  test('rejects a signature longer than the server accepts', async () => {
    const user = userEvent.setup()
    renderWithProviders(
      <EmailSettingsCard researchgroupEmailSettings={{}} setResearchgroupEmailSettings={vi.fn()} />,
    )

    const signature = screen.getByRole('textbox', { name: /Email signature/ })
    await user.click(signature)
    await user.paste('x'.repeat(1001))

    expect(await screen.findByText(/under 1000 characters/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
  })
})
