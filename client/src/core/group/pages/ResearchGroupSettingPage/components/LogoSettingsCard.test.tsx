import { useState } from 'react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { fireEvent, render, screen, userEvent, waitFor } from '@/../test/render'
import SaveBar from '@/core/components/SaveBar/SaveBar'
import type { IResearchGroup } from '@/core/group/requests/responses/researchGroup'
import LogoSettingsCard from './LogoSettingsCard'

const doRequest = vi.hoisted(() => vi.fn())
const showSimpleError = vi.hoisted(() => vi.fn())

vi.mock('@/core/requests/request', () => ({ doRequest }))
vi.mock('@/core/utils/notification', () => ({ showSimpleError, showSimpleSuccess: vi.fn() }))

const GROUP: IResearchGroup = {
  id: 'group-1',
  name: 'Intelligent Systems',
  abbreviation: 'IS',
  campus: 'Garching',
  description: '',
  head: { userId: 'user-1', firstName: 'Ada', lastName: 'Lovelace', avatar: null },
}

const Card = ({ stored }: { stored: string | undefined }) => {
  const [logoVersion, setLogoVersion] = useState(stored)
  return (
    <>
      <LogoSettingsCard group={{ ...GROUP, logoVersion }} onSaved={setLogoVersion} />
      <SaveBar />
    </>
  )
}

const png = new File(['png'], 'logo.png', { type: 'image/png' })
const input = () => document.querySelector<HTMLInputElement>('input[type="file"]')!
const click = (name: string) => userEvent.click(screen.getByRole('button', { name }))
const saveButton = () => screen.queryByRole('button', { name: 'Save changes' })

beforeEach(() => {
  vi.clearAllMocks()
  URL.createObjectURL = vi.fn(() => 'blob:chosen')
  URL.revokeObjectURL = vi.fn()
  doRequest.mockImplementation((_: string, { method }: { method: string }) =>
    Promise.resolve({
      ok: true,
      data: method === 'PUT' ? { ...GROUP, logoVersion: 'v2' } : undefined,
    }),
  )
})

describe('LogoSettingsCard', () => {
  test('previews a chosen logo and uploads it with the save bar', async () => {
    render(<Card stored={undefined} />)
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
    expect(input()).toHaveAccessibleDescription('PNG, JPG, GIF or WebP, up to 2 MB')

    await userEvent.upload(input(), png)
    expect(await screen.findByRole('img', { name: 'Chosen logo' })).toHaveAttribute(
      'src',
      'blob:chosen',
    )
    expect(doRequest).not.toHaveBeenCalled()

    await click('Save changes')
    expect(await screen.findByRole('img', { name: 'Current logo' })).toHaveAttribute(
      'src',
      expect.stringContaining('/api/v2/research-groups/group-1/logo?version=v2'),
    )
    const [path, options] = doRequest.mock.calls[0] as [string, { formData: FormData }]
    expect(path).toBe('/v2/research-groups/group-1/logo')
    expect(options).toMatchObject({ method: 'PUT' })
    expect((options.formData.get('logo') as File).name).toBe('logo.png')
    await waitFor(() => expect(saveButton()).not.toBeInTheDocument())
  })

  test('shows a logo again whose missing file was uploaded once more', async () => {
    render(<Card stored='v2' />)
    fireEvent.error(screen.getByRole('img', { name: 'Current logo' }))
    expect(screen.queryByRole('img')).not.toBeInTheDocument()

    await userEvent.upload(input(), png)
    await click('Save changes')
    // The same image has the same version, and so the same address
    expect(await screen.findByRole('img', { name: 'Current logo' })).toHaveAttribute(
      'src',
      expect.stringContaining('version=v2'),
    )
  })

  test('has no unsaved changes after the stored logo was chosen again', async () => {
    render(<Card stored='v2' />)
    await userEvent.upload(input(), png)
    await click('Save changes')
    await waitFor(() => expect(saveButton()).not.toBeInTheDocument())
    expect(screen.getByRole('img', { name: 'Current logo' })).toBeVisible()
  })

  test('removes the logo', async () => {
    render(<Card stored='v1' />)
    await click('Remove logo')
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
    expect(input()).toHaveFocus()

    await click('Save changes')
    await waitFor(() => expect(saveButton()).not.toBeInTheDocument())
    expect(doRequest).toHaveBeenCalledExactlyOnceWith(
      '/v2/research-groups/group-1/logo',
      expect.objectContaining({ method: 'DELETE' }),
    )
  })

  test('keeps the chosen logo when it could not be saved', async () => {
    doRequest.mockResolvedValue({ ok: false, status: 500 })
    render(<Card stored='v1' />)
    await userEvent.upload(input(), png)
    await click('Save changes')

    await waitFor(() => expect(showSimpleError).toHaveBeenCalledOnce())
    expect(screen.getByRole('img', { name: 'Chosen logo' })).toBeVisible()
    await waitFor(() => expect(saveButton()).toBeEnabled())
  })

  test('refuses an SVG', () => {
    render(<Card stored={undefined} />)
    fireEvent.change(input(), {
      target: { files: [new File(['<svg/>'], 'logo.svg', { type: 'image/svg+xml' })] },
    })
    expect(screen.getByRole('alert')).toHaveTextContent(
      '"logo.svg" is not a PNG, JPG, GIF or WebP image.',
    )
    expect(saveButton()).not.toBeInTheDocument()
  })
})
