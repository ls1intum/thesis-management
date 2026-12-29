import { useState } from 'react'
import { expect, test } from 'vitest'
import { NumberInput } from './NumberInput'
import { render, screen, userEvent } from '@/../test/render'

const Grade = () => {
  const [value, setValue] = useState<number | null>(null)
  return (
    <>
      <NumberInput aria-label='Grade' min={1} max={5} value={value} onValueChange={setValue} />
      <output>{value}</output>
    </>
  )
}

test.each(['1.3', '1,3'])('reads %s as a decimal number', async (text) => {
  render(<Grade />)
  const input = screen.getByRole('textbox', { name: 'Grade' })
  await userEvent.type(input, text)
  await userEvent.tab()
  expect(screen.getByRole('status')).toHaveTextContent('1.3')
  expect(input).toHaveValue('1.3')
})

test.each(['2,7', ' 2.7\t'])('reads the pasted text "%s"', async (text) => {
  render(<Grade />)
  await userEvent.click(screen.getByRole('textbox', { name: 'Grade' }))
  await userEvent.paste(text)
  expect(screen.getByRole('status')).toHaveTextContent('2.7')
})

test('allows only one decimal sign', async () => {
  render(<Grade />)
  const input = screen.getByRole('textbox', { name: 'Grade' })
  await userEvent.type(input, '1.3,5')
  expect(input).toHaveValue('1.35')
})
