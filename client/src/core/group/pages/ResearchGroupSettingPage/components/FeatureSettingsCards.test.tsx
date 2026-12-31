import { useState } from 'react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { render, screen, userEvent, waitFor } from '@/../test/render'
import SaveBar from '@/core/components/SaveBar/SaveBar'
import type { ISettingsCardProps } from '@/core/group/hooks/useSaveSettings'
import type { IResearchGroupSettings } from '@/core/group/requests/responses/researchGroupSettings'
import { doRequest } from '@/core/requests/request'
import InterviewSettingsCard from './InterviewSettingsCard'
import PresentationSettingsCard from './PresentationSettingsCard'
import { testSettings } from './testSettings'

vi.mock('@/core/requests/request', () => ({ doRequest: vi.fn() }))
vi.mock('@/core/utils/notification', () => ({
  showSimpleError: vi.fn(),
  showSimpleSuccess: vi.fn(),
}))

const onSaved = vi.fn()

const Page = ({
  card: Card,
  changes,
}: {
  card: (props: ISettingsCardProps) => React.ReactNode
  changes?: Partial<IResearchGroupSettings>
}) => {
  const [settings, setSettings] = useState(testSettings(changes))
  return (
    <>
      <Card
        settings={settings}
        onSaved={(saved) => {
          onSaved(saved)
          setSettings({ ...settings, ...saved })
        }}
      />
      <SaveBar />
    </>
  )
}

const save = () => userEvent.click(screen.getByRole('button', { name: 'Save changes' }))
const sentData = () => vi.mocked(doRequest).mock.calls[0][1].data
const length = () =>
  screen.queryByRole('textbox', { name: 'Usual length of a presentation in minutes' })

describe('Features that a group can turn off', () => {
  beforeEach(() => {
    onSaved.mockReset()
    vi.mocked(doRequest)
      .mockReset()
      .mockImplementation(((_: string, { data }: { data: object }) =>
        Promise.resolve({
          ok: true,
          status: 200,
          data: testSettings(data as Partial<IResearchGroupSettings>),
        })) as never)
  })

  test('turns presentations off without touching their usual length', async () => {
    render(<Page card={PresentationSettingsCard} />)
    expect(length()).toBeVisible()

    await userEvent.click(screen.getByRole('switch', { name: 'The group uses presentations' }))
    expect(length()).not.toBeInTheDocument()
    await save()

    await waitFor(() => expect(onSaved).toHaveBeenCalled())
    expect(sentData()).toEqual({ featureSettings: { presentationsEnabled: false } })
    expect(onSaved).toHaveBeenCalledWith(
      expect.objectContaining({ featureSettings: { presentationsEnabled: false } }),
    )
  })

  test('can turn presentations off while the length is invalid', async () => {
    render(<Page card={PresentationSettingsCard} />)
    await userEvent.clear(length() as HTMLElement)
    await userEvent.click(screen.getByRole('switch', { name: 'The group uses presentations' }))
    await save()

    await waitFor(() => expect(doRequest).toHaveBeenCalledTimes(1))
    expect(sentData()).toEqual({ featureSettings: { presentationsEnabled: false } })
    // Nothing is left to save
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Save changes' })).not.toBeInTheDocument(),
    )
  })

  test('turns interviews on again', async () => {
    render(
      <Page
        card={InterviewSettingsCard}
        changes={{ featureSettings: { interviewsEnabled: false } }}
      />,
    )
    const interviews = screen.getByRole('switch', { name: 'The group uses interviews' })
    expect(interviews).not.toBeChecked()

    await userEvent.click(interviews)
    await save()

    await waitFor(() => expect(doRequest).toHaveBeenCalledTimes(1))
    expect(sentData()).toEqual({ featureSettings: { interviewsEnabled: true } })
  })
})
