import { describe, expect, test, vi } from 'vitest'
import { fireEvent } from '@testing-library/react'
import { renderWithProviders, screen } from '@/../test/render'
import ResearchGroupLink from '@/core/group/components/ResearchGroupLink/ResearchGroupLink'

describe('ResearchGroupLink', () => {
  test('links the name to the website in a new tab without triggering the row click', () => {
    const onRowClick = vi.fn()
    renderWithProviders(
      <div onClick={onRowClick}>
        <ResearchGroupLink group={{ id: '1', name: 'ASE', websiteUrl: 'https://ase.cit.tum.de' }} />
      </div>,
    )

    const link = screen.getByRole('link', { name: 'ASE' })
    expect(link).toHaveAttribute('href', 'https://ase.cit.tum.de')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    fireEvent.click(link)
    expect(onRowClick).not.toHaveBeenCalled()
  })

  test.each([undefined, '', 'javascript:alert(1)', 'not a url'])(
    'shows plain text for website %s',
    (websiteUrl) => {
      renderWithProviders(<ResearchGroupLink group={{ id: '1', name: 'ASE', websiteUrl }} />)

      expect(screen.getByText('ASE')).toBeInTheDocument()
      expect(screen.queryByRole('link')).not.toBeInTheDocument()
    },
  )
})
