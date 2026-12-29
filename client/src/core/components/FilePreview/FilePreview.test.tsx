import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

// PDF previews used to be wide, short boxes that cut off most of the first page (#699).

import { render, screen } from '@/../test/render'
import FilePreview from '@/core/components/FilePreview/FilePreview'

describe('FilePreview', () => {
  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:http://localhost/document')
    URL.revokeObjectURL = vi.fn()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  test('shows a PDF in a page-shaped box that fits on the screen', () => {
    render(
      <FilePreview file={new File(['%PDF-1.4'], 'thesis.pdf')} type='pdf' aspectRatio={16 / 6} />,
    )

    const box = screen.getByTestId('pdf-page-preview')
    // Never taller than the screen: then narrower instead. (jsdom does not keep aspect-ratio;
    // the A4 shape is checked in the browser.)
    expect(box.getAttribute('style')).toContain('dvh')
    expect(screen.getByTitle('thesis.pdf')).toHaveAttribute(
      'src',
      'blob:http://localhost/document#toolbar=0&navpanes=0',
    )
  })

  test('keeps the aspect ratio for images', () => {
    render(<FilePreview file={new File(['x'], 'photo.png')} type='image' />)

    expect(screen.queryByTestId('pdf-page-preview')).not.toBeInTheDocument()
    expect(screen.getByAltText('photo.png')).toBeInTheDocument()
  })

  test('fills the full-screen view without the page box', () => {
    render(<FilePreview file={new File(['%PDF-1.4'], 'thesis.pdf')} type='pdf' fill />)

    expect(screen.queryByTestId('pdf-page-preview')).not.toBeInTheDocument()
    expect(screen.getByTitle('thesis.pdf')).toHaveAttribute('src', 'blob:http://localhost/document')
  })
})
