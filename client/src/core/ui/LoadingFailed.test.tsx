import { describe, expect, it, vi } from 'vitest'
import { render, screen, userEvent } from '@/../test/render'
import { LoadingFailed } from './LoadingFailed'

describe('LoadingFailed', () => {
  it('says what is missing and loads it again', async () => {
    const onRetry = vi.fn()
    render(
      <LoadingFailed title='The files could not be loaded' headingLevel={3} onRetry={onRetry} />,
    )
    expect(
      screen.getByRole('heading', { level: 3, name: 'The files could not be loaded' }),
    ).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('cannot be pressed twice', () => {
    render(<LoadingFailed title='The files could not be loaded' onRetry={vi.fn()} retrying />)
    expect(screen.getByRole('button', { name: 'Try again' })).toBeDisabled()
  })
})
