import { describe, expect, test, vi } from 'vitest'
import { render, screen, userEvent, waitFor, within } from '@/../test/render'
import ConfirmationButton from '@/core/components/ConfirmationButton/ConfirmationButton'

const open = async (user: ReturnType<typeof userEvent.setup>, name = 'Delete item') => {
  await user.click(screen.getByRole('button', { name }))
  return screen.findByRole('alertdialog', { name: 'Delete?' })
}

describe('ConfirmationButton', () => {
  test('asks first and explains what will happen', async () => {
    const user = userEvent.setup()
    const onConfirm = vi.fn()
    render(
      <ConfirmationButton
        confirmationTitle='Delete?'
        confirmationText='Are you sure?'
        confirmationAdditionalInformation='Two files belong to it.'
        onClick={onConfirm}
      >
        Delete item
      </ConfirmationButton>,
    )

    const dialog = await open(user)
    expect(dialog).toHaveAccessibleDescription('Are you sure?')
    expect(dialog).toHaveTextContent('Two files belong to it.')
    expect(onConfirm).not.toHaveBeenCalled()
  })

  test('cancelling does nothing and returns to the button', async () => {
    const user = userEvent.setup()
    const onConfirm = vi.fn()
    render(
      <ConfirmationButton
        confirmationTitle='Delete?'
        confirmationText='Are you sure?'
        onClick={onConfirm}
      >
        Delete item
      </ConfirmationButton>,
    )

    const dialog = await open(user)
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))

    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(onConfirm).not.toHaveBeenCalled()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Delete item' })).toHaveFocus())
  })

  test('the confirming button repeats the action and runs it once', async () => {
    const user = userEvent.setup()
    const onConfirm = vi.fn()
    render(
      <ConfirmationButton
        confirmationTitle='Delete?'
        confirmationText='Are you sure?'
        onClick={onConfirm}
      >
        Delete item
      </ConfirmationButton>,
    )

    const dialog = await open(user)
    await user.click(within(dialog).getByRole('button', { name: 'Delete item' }))

    expect(onConfirm).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
  })

  test('uses the name of the button when it only shows an icon', async () => {
    const user = userEvent.setup()
    const onConfirm = vi.fn()
    render(
      <ConfirmationButton
        aria-label='Delete item'
        icon={<svg />}
        confirmationTitle='Delete?'
        confirmationText='Are you sure?'
        onClick={onConfirm}
      />,
    )

    const dialog = await open(user)
    await user.click(within(dialog).getByRole('button', { name: 'Delete item' }))
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  test('neither submits the form nor opens the row around it', async () => {
    const user = userEvent.setup()
    const onRow = vi.fn()
    const onSubmit = vi.fn((event: { preventDefault: () => void }) => event.preventDefault())
    render(
      // Stands for a clickable table row
      <div onClick={onRow}>
        <form onSubmit={onSubmit}>
          <ConfirmationButton confirmationTitle='Delete?' confirmationText='Are you sure?'>
            Delete item
          </ConfirmationButton>
        </form>
      </div>,
    )

    for (const answer of ['Cancel', 'Delete item']) {
      const dialog = await open(user)
      await user.click(within(dialog).getByText('Are you sure?'))
      await user.click(within(dialog).getByRole('button', { name: answer }))
      await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    }

    expect(onRow).not.toHaveBeenCalled()
    expect(onSubmit).not.toHaveBeenCalled()
  })
})
