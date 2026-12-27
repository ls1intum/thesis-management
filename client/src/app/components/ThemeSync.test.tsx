import { render } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { afterEach, describe, expect, it } from 'vitest'
import { ThemeSync } from './ThemeSync'

afterEach(() => {
  delete document.documentElement.dataset.theme
})

describe('ThemeSync', () => {
  it.each(['light', 'dark'] as const)('sets data-theme to %s', (scheme) => {
    render(
      <MantineProvider forceColorScheme={scheme}>
        <ThemeSync />
      </MantineProvider>,
    )
    expect(document.documentElement).toHaveAttribute('data-theme', scheme)
  })

  it('follows a change of the colour scheme', () => {
    const { rerender } = render(
      <MantineProvider forceColorScheme='light'>
        <ThemeSync />
      </MantineProvider>,
    )
    rerender(
      <MantineProvider forceColorScheme='dark'>
        <ThemeSync />
      </MantineProvider>,
    )
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
  })
})
