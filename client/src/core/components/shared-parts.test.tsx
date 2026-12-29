import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { render, screen, userEvent } from '@/../test/render'
import DeleteButton from '@/core/components/DeleteButton/DeleteButton'
import LabeledItem from '@/core/components/LabeledItem/LabeledItem'
import NotFound from '@/core/components/NotFound/NotFound'
import PageLoader from '@/core/components/PageLoader/PageLoader'

describe('DeleteButton', () => {
  it('says what it deletes', async () => {
    const onClick = vi.fn()
    render(<DeleteButton label='Delete comment' onClick={onClick} />)
    await userEvent.click(screen.getByRole('button', { name: 'Delete comment' }))
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('explains why something cannot be deleted, also to people who use the keyboard', async () => {
    const onClick = vi.fn()
    render(<DeleteButton label='Delete slot' onClick={onClick} blockedBy='The slot is booked.' />)
    const button = screen.getByRole('button', { name: 'Delete slot' })
    expect(button).toHaveAttribute('aria-disabled', 'true')
    expect(button).toHaveAccessibleDescription('The slot is booked.')

    await userEvent.tab()
    expect(button).toHaveFocus()
    expect(await screen.findByRole('tooltip')).toHaveTextContent('The slot is booked.')
    await userEvent.click(button)
    expect(onClick).not.toHaveBeenCalled()
  })
})

describe('LabeledItem', () => {
  it('connects the label with its value', () => {
    render(<LabeledItem label='Email' value='ada@example.com' />)
    expect(screen.getByRole('group', { name: 'Email' })).toHaveTextContent('ada@example.com')
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('copies the value', async () => {
    const user = userEvent.setup()
    render(<LabeledItem label='Email' value='Ada' copyText='ada@example.com' />)
    await user.click(screen.getByRole('button', { name: 'Copy email' }))
    expect(await navigator.clipboard.readText()).toBe('ada@example.com')
    expect(await screen.findByRole('button', { name: 'Copied' })).toBeInTheDocument()
  })
})

describe('page states', () => {
  it('names the loading indicator', () => {
    render(<PageLoader />)
    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument()
  })

  it('offers a way on when a page does not exist', () => {
    render(
      <MemoryRouter>
        <NotFound />
      </MemoryRouter>,
    )
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to the start page' })).toHaveAttribute('href', '/')
  })
})
