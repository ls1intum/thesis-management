import { describe, expect, test, vi } from 'vitest'

vi.mock('@/core/config/global', () => ({
  GLOBAL_CONFIG: {
    chair_name: 'Chair',
    chair_url: 'https://chair.example.org',
    footer_links: [{ label: 'Thesis Guide', url: 'https://wiki.example.org/thesis' }],
  },
}))

import { MemoryRouter } from 'react-router'
import { renderWithProviders, screen } from '@/../test/render'
import Footer from '@/core/components/Footer/Footer'

describe('Footer', () => {
  test('shows the configured footer links, opening in a new tab', () => {
    renderWithProviders(
      <MemoryRouter>
        <Footer />
      </MemoryRouter>,
    )

    const link = screen.getByRole('link', { name: 'Thesis Guide' })
    expect(link).toHaveAttribute('href', 'https://wiki.example.org/thesis')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    expect(screen.getByRole('link', { name: 'Docs' })).toBeInTheDocument()
  })
})
