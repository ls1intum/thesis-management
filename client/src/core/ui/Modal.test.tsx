import { useRef, useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { render, screen, userEvent, waitFor } from '@/../test/render'
import { Modal, ModalBody } from './Modal'
import { RichTextField } from './rich-text/RichTextField'

const onSubmit = vi.fn()

const Page = () => {
  const [opened, setOpened] = useState(false)
  const target = useRef<HTMLButtonElement>(null)
  return (
    <>
      <button type='button' onClick={() => setOpened(true)}>
        Open
      </button>
      <button type='button' ref={target}>
        Focus target
      </button>
      <Modal
        title='Close topic'
        opened={opened}
        onClose={() => setOpened(false)}
        finalFocus={target}
      >
        <ModalBody onSubmit={onSubmit} actions={<button type='submit'>Confirm</button>}>
          <input aria-label='Reason' />
        </ModalBody>
      </Modal>
    </>
  )
}

const openDialog = async () => {
  await userEvent.click(screen.getByRole('button', { name: 'Open' }))
  return screen.findByRole('dialog', { name: 'Close topic' })
}

describe('Modal', () => {
  it('is closed with Escape or its button and moves the focus to the given element', async () => {
    render(<Page />)
    expect(screen.queryByRole('dialog')).toBeNull()

    for (const close of [
      () => userEvent.keyboard('{Escape}'),
      () => userEvent.click(screen.getByRole('button', { name: 'Close' })),
    ]) {
      await openDialog()
      await close()
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
      expect(screen.getByRole('button', { name: 'Focus target' })).toHaveFocus()
    }
  })

  it('starts in the first field instead of on the close button', async () => {
    render(<Page />)
    await openDialog()
    await waitFor(() => expect(screen.getByLabelText('Reason')).toHaveFocus())
  })

  it('starts in a formatted text instead of on its first format', async () => {
    render(
      <Modal title='Presentation note' opened onClose={vi.fn()}>
        <ModalBody>
          <RichTextField label='Note' value='' onChange={vi.fn()} />
        </ModalBody>
      </Modal>,
    )
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Note' })).toHaveFocus())
  })

  it('keeps its text while it fades out, although its owner has already forgotten it', async () => {
    const animation = { finished: new Promise(() => {}) } as unknown as Animation
    Element.prototype.getAnimations = () => [animation]
    try {
      const modal = (opened: boolean, name: string) => (
        <Modal title={`Edit ${name}`} opened={opened} onClose={vi.fn()}>
          <ModalBody>{name} is open.</ModalBody>
        </Modal>
      )
      const { rerender } = render(modal(true, 'Tests'))
      await screen.findByRole('dialog', { name: 'Edit Tests' })
      rerender(modal(false, 'nothing'))
      expect(screen.getByText('Tests is open.')).toBeInTheDocument()
      expect(screen.getByText('Edit Tests')).toBeInTheDocument()
    } finally {
      Reflect.deleteProperty(Element.prototype, 'getAnimations')
    }
  })

  it('submits its form with the Enter key without reloading the page', async () => {
    render(<Page />)
    await openDialog()
    await userEvent.type(screen.getByLabelText('Reason'), 'Filled{Enter}')
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('dialog')).toBeVisible()
  })

  it('starts with empty fields whenever it opens', async () => {
    render(<Page />)
    await openDialog()
    await userEvent.type(screen.getByLabelText('Reason'), 'Filled')
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await openDialog()
    expect(screen.getByLabelText('Reason')).toHaveValue('')
  })
})
