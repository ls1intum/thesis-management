import { beforeEach, describe, expect, test, vi } from 'vitest'
import { render, screen, userEvent, waitFor } from '@/../test/render'
import SaveBar from '@/core/components/SaveBar/SaveBar'
import type { IResearchGroupSettings } from '@/core/group/requests/responses/researchGroupSettings'
import { doRequest } from '@/core/requests/request'
import EmailSettingsCard from './EmailSettingsCard'
import { testSettings } from './testSettings'

vi.mock('@/core/requests/request', () => ({ doRequest: vi.fn() }))
vi.mock('@/core/utils/notification', () => ({
  showSimpleError: vi.fn(),
  showSimpleSuccess: vi.fn(),
}))

const STORED_SIGNATURE = '<p>Kind regards,<br/>The Example Chair</p>'
const WEEKLY = { applicationDigestEnabled: true, applicationDigestInterval: 'WEEKLY' } as const

const onSaved = vi.fn()

const renderCard = (changes: Partial<IResearchGroupSettings> = {}) => {
  render(
    <>
      <EmailSettingsCard settings={testSettings(changes)} onSaved={onSaved} />
      <SaveBar />
    </>,
  )
  return userEvent.setup()
}

const saveButton = () => screen.getByRole('button', { name: 'Save changes' })
const signature = () => screen.getByRole('textbox', { name: 'Email signature' })
const digest = () => screen.getByRole('checkbox', { name: 'Send application digest' })

/** The only request, which contains only what was changed. */
const sentData = () => {
  expect(doRequest).toHaveBeenCalledTimes(1)
  return (vi.mocked(doRequest).mock.calls[0][1] as { data: Partial<IResearchGroupSettings> }).data
}

describe('EmailSettingsCard', () => {
  beforeEach(() => {
    onSaved.mockReset()
    vi.mocked(doRequest)
      .mockReset()
      .mockResolvedValue({
        ok: true,
        status: 200,
        data: testSettings({ applicationDigestSettings: WEEKLY }),
      } as never)
  })

  // The server replaces `emailSettings` as a unit. A save that leaves out the signature would
  // therefore clear the stored one.
  test('sends the stored signature back when only the address changes', async () => {
    const user = renderCard({
      emailSettings: {
        applicationNotificationEmail: 'old@example.edu',
        emailSignature: STORED_SIGNATURE,
      },
    })

    const address = screen.getByRole('textbox', { name: 'Additional address for new applications' })
    await user.clear(address)
    await user.type(address, 'new@example.edu')
    await user.click(saveButton())

    expect(sentData()).toEqual({
      emailSettings: {
        applicationNotificationEmail: 'new@example.edu',
        emailSignature: STORED_SIGNATURE,
      },
    })
  })

  test('saves an edited signature, trimmed, with its line breaks', async () => {
    const user = renderCard()

    expect(screen.queryByRole('button', { name: 'Save changes' })).not.toBeInTheDocument()
    await user.type(signature(), '  Kind regards,{Enter}Chair of Example Studies  ')
    await user.click(saveButton())

    expect(sentData()).toEqual({
      emailSettings: {
        applicationNotificationEmail: null,
        emailSignature: 'Kind regards,\nChair of Example Studies',
      },
    })
  })

  test('clearing the signature restores the default', async () => {
    const user = renderCard({ emailSettings: { emailSignature: 'Kind regards' } })

    await user.clear(signature())
    await user.click(saveButton())

    expect(sentData().emailSettings?.emailSignature).toBeNull()
  })

  test('rejects a signature longer than the server accepts', async () => {
    const user = renderCard()

    await user.click(signature())
    await user.paste('x'.repeat(1001))
    await user.click(saveButton())

    expect(await screen.findByText(/at most 1000 characters/)).toBeInTheDocument()
    expect(doRequest).not.toHaveBeenCalled()
  })

  test('saves the digest with the chosen interval and passes it to the page', async () => {
    const user = renderCard()

    expect(digest()).not.toBeChecked()
    expect(screen.queryByRole('radio')).not.toBeInTheDocument()

    await user.click(digest())
    await user.click(screen.getByRole('radio', { name: 'Every Monday' }))
    await user.click(saveButton())

    expect(sentData().applicationDigestSettings).toEqual(WEEKLY)
    await waitFor(() =>
      expect(onSaved).toHaveBeenCalledWith(
        expect.objectContaining({ applicationDigestSettings: WEEKLY }),
      ),
    )
  })

  test('keeps the interval when the digest is switched off', async () => {
    const user = renderCard({ applicationDigestSettings: WEEKLY })

    expect(screen.getByRole('radio', { name: 'Every Monday' })).toBeChecked()
    await user.click(digest())
    await user.click(saveButton())

    expect(sentData().applicationDigestSettings).toEqual({
      ...WEEKLY,
      applicationDigestEnabled: false,
    })
  })
})
