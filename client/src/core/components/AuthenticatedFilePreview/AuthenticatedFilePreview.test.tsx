import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

// Application documents are hard to read in the small inline preview (#1469), so the preview
// offers a full-screen view and the browser's own viewer in a new tab.

const requestMock = vi.hoisted(() => ({ doRequest: vi.fn() }))

vi.mock('@/core/requests/request', () => requestMock)
vi.mock('@/core/utils/notification', () => ({ showSimpleError: vi.fn() }))

import { renderWithProviders, screen, userEvent, waitFor } from '@/../test/render'
import { AuthenticatedFilePreview } from '@/core/components/AuthenticatedFilePreview/AuthenticatedFilePreview'

const respondWithFile = () => {
  requestMock.doRequest.mockImplementation(
    (_url: string, _options: unknown, callback: (response: unknown) => void) => {
      callback({ ok: true, status: 200, data: new Blob(['%PDF-1.4']) })
      return () => {}
    },
  )
}

describe('AuthenticatedFilePreview', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    URL.createObjectURL = vi.fn(() => 'blob:http://localhost/document')
    URL.revokeObjectURL = vi.fn()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  test('opens a PDF in a full-screen view with the viewer toolbar', async () => {
    respondWithFile()
    const user = userEvent.setup()
    renderWithProviders(
      <AuthenticatedFilePreview url='/v2/files/cv' filename='cv.pdf' type='pdf' />,
    )

    await user.click(await screen.findByRole('button', { name: 'Full screen' }))

    const dialog = await screen.findByRole('dialog', { name: 'cv.pdf' })
    const frame = dialog.querySelector('iframe')
    // The inline preview hides the toolbar; the full-screen view keeps it for zooming.
    expect(frame?.getAttribute('src')).toBe('blob:http://localhost/document')
  })

  test('opens the document in a new tab', async () => {
    respondWithFile()
    const open = vi.spyOn(window, 'open').mockReturnValue(null)
    const user = userEvent.setup()
    renderWithProviders(
      <AuthenticatedFilePreview url='/v2/files/cv' filename='cv.pdf' type='pdf' />,
    )

    await user.click(await screen.findByRole('button', { name: 'Open in new tab' }))

    expect(open).toHaveBeenCalledWith('blob:http://localhost/document', '_blank')
  })

  test('offers neither for a file the browser cannot show', async () => {
    respondWithFile()
    renderWithProviders(
      <AuthenticatedFilePreview url='/v2/files/archive' filename='archive.zip' type='any' />,
    )

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Download' })).toBeInTheDocument(),
    )
    expect(screen.queryByRole('button', { name: 'Full screen' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Open in new tab' })).not.toBeInTheDocument()
  })
})
