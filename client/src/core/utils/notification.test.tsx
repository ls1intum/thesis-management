import { act } from 'react'
import { Toaster } from '@tumaet/ui-react'
import { afterEach, describe, expect, it } from 'vitest'
import { render, screen } from '@/../test/render'
import { showSimpleError, showSimpleSuccess, toasts } from './notification'

afterEach(() => act(() => toasts.close()))

describe('notifications', () => {
  it('announces an error at once', async () => {
    render(<Toaster manager={toasts} />)
    act(() => showSimpleError('The topic could not be saved.'))
    expect(await screen.findByRole('alert')).toHaveTextContent('The topic could not be saved.')
  })

  it('shows a success without interrupting', async () => {
    render(<Toaster manager={toasts} />)
    act(() => showSimpleSuccess('Topic created successfully'))
    expect(await screen.findByText('Topic created successfully')).toBeVisible()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('keeps messages from before the page is rendered', async () => {
    showSimpleError('Your session has ended.')
    render(<Toaster manager={toasts} />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Your session has ended.')
  })
})
