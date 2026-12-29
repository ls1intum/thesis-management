import { useState } from 'react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { render, screen, userEvent, waitFor } from '@/../test/render'
import SaveBar from '@/core/components/SaveBar/SaveBar'
import type { IResearchGroupSettings } from '@/core/group/requests/responses/researchGroupSettings'
import { doRequest } from '@/core/requests/request'
import ApplicationLimitSettingsCard from './ApplicationLimitSettingsCard'
import { testSettings } from './testSettings'

vi.mock('@/core/requests/request', () => ({ doRequest: vi.fn() }))
vi.mock('@/core/utils/notification', () => ({
  showSimpleError: vi.fn(),
  showSimpleSuccess: vi.fn(),
}))

const Card = ({ enabled }: { enabled: boolean }) => {
  const [settings, setSettings] = useState(
    testSettings({
      applicationLimitSettings: { applicationLimitEnabled: enabled, maxOpenApplications: 3 },
    }),
  )
  return (
    <>
      <ApplicationLimitSettingsCard
        settings={settings}
        onSaved={(changes) => setSettings({ ...settings, ...changes })}
      />
      <SaveBar />
    </>
  )
}

/** Answers like the server, which returns the settings after the change. */
const storeSettings = () =>
  vi.mocked(doRequest).mockImplementation(((_: string, { data }: { data: object }) =>
    Promise.resolve({
      ok: true,
      status: 200,
      data: testSettings(data as Partial<IResearchGroupSettings>),
    })) as never)

const limitSwitch = () =>
  screen.getByRole('switch', { name: 'Limit open applications per student' })
const maximum = () =>
  screen.findByRole('textbox', { name: 'Maximum open applications per student' })

const saveButton = () => screen.getByRole('button', { name: 'Save changes' })
const save = () => userEvent.click(saveButton())

describe('ApplicationLimitSettingsCard', () => {
  beforeEach(() => {
    vi.mocked(doRequest).mockReset()
  })

  test('saves the limit with the stored maximum when it is switched on', async () => {
    const user = userEvent.setup()
    storeSettings()
    render(<Card enabled={false} />)

    await user.click(limitSwitch())
    expect(await maximum()).toHaveValue('3')
    expect(doRequest).not.toHaveBeenCalled()
    await save()

    await waitFor(() => expect(doRequest).toHaveBeenCalledTimes(1))
    expect(vi.mocked(doRequest).mock.calls[0][1]).toMatchObject({
      method: 'POST',
      data: { applicationLimitSettings: { applicationLimitEnabled: true, maxOpenApplications: 3 } },
    })
  })

  test('stays changed when the change could not be saved', async () => {
    const user = userEvent.setup()
    vi.mocked(doRequest).mockResolvedValue({ ok: false, status: 500 } as never)
    render(<Card enabled={false} />)

    await user.click(limitSwitch())
    await save()

    await waitFor(() => expect(saveButton()).toBeEnabled())
    expect(limitSwitch()).toBeChecked()
    await user.click(screen.getByRole('button', { name: 'Discard' }))
    expect(limitSwitch()).not.toBeChecked()
  })

  test('saves a new maximum, but not an empty field', async () => {
    const user = userEvent.setup()
    storeSettings()
    render(<Card enabled />)

    await user.clear(await maximum())
    await save()
    expect(await screen.findByText(/whole number, at least 1/)).toBeInTheDocument()

    await user.type(await maximum(), '5')
    expect(doRequest).not.toHaveBeenCalled()
    await save()

    await waitFor(() => expect(doRequest).toHaveBeenCalledTimes(1))
    expect(vi.mocked(doRequest).mock.calls[0][1]).toMatchObject({
      data: { applicationLimitSettings: { applicationLimitEnabled: true, maxOpenApplications: 5 } },
    })
  })
})
