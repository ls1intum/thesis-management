import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, userEvent, waitFor, within } from '@/../test/render'

const comments = vi.hoisted(() => ({ postComment: vi.fn(), posting: false }))
vi.mock('@/thesis/providers/ThesisCommentsProvider/hooks', () => ({
  useThesisCommentsContext: () => ({ ...comments, thesis: { state: 'WRITING' } }),
}))

import ThesisCommentsForm from './ThesisCommentsForm'

const field = () => screen.getByRole('textbox', { name: 'Comment' })
const post = () => screen.getByRole('button', { name: 'Post comment' })

describe('ThesisCommentsForm', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    URL.createObjectURL = vi.fn(() => 'blob:notes')
    URL.revokeObjectURL = vi.fn()
  })

  it('posts a comment and is empty afterwards', async () => {
    comments.postComment.mockResolvedValue(true)
    render(<ThesisCommentsForm />)
    expect(post()).toBeDisabled()

    await userEvent.type(field(), 'Well done')
    await userEvent.click(post())

    expect(comments.postComment).toHaveBeenCalledExactlyOnceWith('Well done', undefined)
    await waitFor(() => expect(field()).toHaveValue(''))
  })

  it('keeps the comment and the file when it cannot be posted', async () => {
    comments.postComment.mockResolvedValue(false)
    const user = userEvent.setup()
    render(<ThesisCommentsForm />)
    await user.type(field(), 'Well done')
    await user.click(screen.getByRole('button', { name: 'Attach file' }))
    const dialog = await screen.findByRole('dialog', { name: 'Attach file' })
    const file = new File(['x'], 'notes.pdf', { type: 'application/pdf' })
    await user.upload(dialog.querySelector<HTMLInputElement>('input[type="file"]')!, file)
    await user.click(within(dialog).getByRole('button', { name: 'Attach' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(screen.getByRole('button', { name: 'Attach file' })).toBeDisabled()

    await user.click(post())

    await waitFor(() => expect(comments.postComment).toHaveBeenCalledWith('Well done', file))
    expect(field()).toHaveValue('Well done')
    expect(screen.getByText('notes.pdf')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Remove notes.pdf' }))
    expect(screen.queryByText('notes.pdf')).toBeNull()
  })
})
