import { useRef, useState } from 'react'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { render, screen, userEvent, waitFor } from '@/../test/render'
import { useForm } from '@/core/hooks/form'
import { Modal, ModalBody } from './Modal'
import { RichTextField } from './rich-text/RichTextField'
import { TextField } from './TextField'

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

describe('A dialog with a form', () => {
  let finish: () => void

  const Form = ({ onSaved }: { onSaved: () => void }) => {
    const form = useForm({ initialValues: { name: 'Chair' } })
    return (
      <ModalBody
        unsaved={form.isDirty}
        submitting={form.submitting}
        onSubmit={form.onSubmit(async () => {
          await new Promise<void>((resolve) => (finish = resolve))
          onSaved()
        })}
        actions={<button type='submit'>Save</button>}
      >
        <TextField label='Name' {...form.field('name')} />
      </ModalBody>
    )
  }

  const FormPage = () => {
    const [opened, setOpened] = useState(true)
    return (
      <Modal title='Edit group' opened={opened} onClose={() => setOpened(false)}>
        <Form onSaved={() => setOpened(false)} />
      </Modal>
    )
  }

  const press = (name: string) => userEvent.click(screen.getByRole('button', { name }))
  const expectClosed = () =>
    waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

  beforeAll(() => {
    // jsdom cannot animate
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
  })

  it('is closed at once as long as nothing has changed', async () => {
    render(<FormPage />)
    await press('Cancel')
    await expectClosed()
  })

  it('stays open until the changes are saved or discarded', async () => {
    render(<FormPage />)
    await userEvent.type(screen.getByLabelText('Name'), ' A')
    expect(screen.getByRole('status')).toHaveTextContent('You have unsaved changes.')

    for (const close of [() => userEvent.keyboard('{Escape}'), () => press('Close')]) {
      await close()
      expect(screen.getByRole('status')).toHaveTextContent('Save or discard your changes first.')
      expect(screen.getByLabelText('Name')).toHaveValue('Chair A')
    }

    await press('Discard')
    await expectClosed()
  })

  it('closes on its own after saving', async () => {
    render(<FormPage />)
    await userEvent.type(screen.getByLabelText('Name'), ' A')
    await press('Save')
    finish()
    await expectClosed()
  })
})
