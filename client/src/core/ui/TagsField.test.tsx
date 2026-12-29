import { useState } from 'react'
import { expect, test, vi } from 'vitest'
import { fireEvent, render, screen, userEvent } from '@/../test/render'
import { TagsField } from './TagsField'

const onSend = vi.fn()

const Page = () => {
  const [value, setValue] = useState<string[]>([])
  return (
    <>
      <TagsField label='Email addresses' value={value} onChange={setValue} />
      <button onClick={() => onSend(value)}>Send</button>
    </>
  )
}

// A new row of chips would move the button away between pressing and releasing the mouse button
test('Text that was not confirmed counts at once, but is shown as a chip only after the click', async () => {
  const user = userEvent.setup()
  render(<Page />)
  const field = screen.getByLabelText('Email addresses')
  await user.type(field, 'guest@example.org')

  const send = screen.getByRole('button', { name: 'Send' })
  await user.pointer({ keys: '[MouseLeft>]', target: send })
  expect(send).toHaveFocus()
  fireEvent.focusIn(send)
  expect(screen.queryByRole('button', { name: 'Remove guest@example.org' })).toBeNull()
  expect(field).toHaveValue('guest@example.org')

  await user.pointer({ keys: '[/MouseLeft]', target: send })
  expect(onSend).toHaveBeenCalledWith(['guest@example.org'])
  expect(screen.getByRole('button', { name: 'Remove guest@example.org' })).toBeVisible()
  expect(field).toHaveValue('')
})

test('Leaving the field with the keyboard adds the text once', async () => {
  const user = userEvent.setup()
  render(<Page />)
  const field = screen.getByLabelText('Email addresses')
  await user.type(field, 'one')
  await user.tab()
  expect(screen.getByRole('button', { name: 'Remove one' })).toBeVisible()
  expect(field).toHaveValue('')

  await user.type(field, 'two{Enter}')
  expect(screen.getAllByRole('button', { name: /^Remove/ })).toHaveLength(2)
})
