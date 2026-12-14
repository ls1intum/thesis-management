import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

// Application documents are hard to read in the small inline preview (#1469), so the preview
// offers a full-screen view and the browser's own viewer in a new tab.

const requestMock = vi.hoisted(() => ({ doRequest: vi.fn() }))

vi.mock('@/core/requests/request', () => requestMock)
vi.mock('@/core/utils/notification', () => ({ showSimpleError: vi.fn() }))

import { renderWithProviders, screen, userEvent, waitFor } from '@/../test/render'
import { AuthenticatedFilePreview } from '@/core/components/AuthenticatedFilePreview/AuthenticatedFilePreview'

const respondWithFile = (content: BlobPart = '%PDF-1.4') => {
  requestMock.doRequest.mockImplementation(
    (_url: string, _options: unknown, callback: (response: unknown) => void) => {
      callback({ ok: true, status: 200, data: new Blob([content]) })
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

  test.each([
    ['HTML disguised as a PDF', 'cv.pdf', 'pdf', '<html><script>alert(1)</script></html>'],
    ['an SVG image', 'logo.svg', 'image', '<svg onload="alert(1)"></svg>'],
    ['HTML disguised as a PNG', 'photo.png', 'image', '<script>alert(1)</script>'],
  ] as const)(
    'never shows %s in the browser, only offers the download',
    async (_, filename, type, content) => {
      respondWithFile(content)
      const open = vi.spyOn(window, 'open').mockReturnValue(null)
      const { container } = renderWithProviders(
        <AuthenticatedFilePreview url='/v2/files/doc' filename={filename} type={type} />,
      )

      expect(await screen.findByRole('button', { name: 'Download' })).toBeInTheDocument()
      await waitFor(() => expect(screen.getByText(filename)).toBeInTheDocument())
      expect(screen.queryByRole('button', { name: 'Full screen' })).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Open in new tab' })).not.toBeInTheDocument()
      expect(container.querySelector('iframe, img')).toBeNull()
      expect(open).not.toHaveBeenCalled()
    },
  )

  test('shows a real PNG image', async () => {
    respondWithFile(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]))
    renderWithProviders(
      <AuthenticatedFilePreview url='/v2/files/doc' filename='photo.png' type='image' />,
    )

    expect(await screen.findByRole('button', { name: 'Open in new tab' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'photo.png' })).toBeInTheDocument()
  })
})
