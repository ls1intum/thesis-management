import { useState } from 'react'
import { describe, expect, test } from 'vitest'
import { act, render, screen, userEvent, waitFor } from '@/../test/render'
import { TextField } from '@/core/ui/TextField'
import { useStoredForm } from './useStoredForm'

type Values = { name: string; place: string }

/** Ends the request that is running. Without values, it failed. */
let finish: (saved?: Values) => void

const Form = () => {
  const [stored, setStored] = useState<Values>({ name: 'Chair', place: 'Garching' })
  const form = useStoredForm(stored)

  const save = async () => {
    const saved = await new Promise<Values | undefined>((resolve) => (finish = resolve))
    if (saved) setStored(saved)
  }

  return (
    <form onSubmit={(event) => void form.onSubmit(save)(event)}>
      <TextField label='Name' {...form.field('name')} />
      <TextField label='Place' {...form.field('place')} />
      <button type='submit'>{form.submitting ? 'Saving' : 'Save'}</button>
      <button type='button' onClick={() => setStored({ name: 'Other', place: 'Munich' })}>
        Change stored values
      </button>
      {form.isDirty && <p>Not saved</p>}
    </form>
  )
}

const name = () => screen.getByRole('textbox', { name: 'Name' })
const place = () => screen.getByRole('textbox', { name: 'Place' })

/** Changes the name, presses "Save" and goes on with `typed` before the server answers. */
const typeWhileSaving = async (typed: string) => {
  render(<Form />)
  await userEvent.type(name(), ' A ')
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
  if (typed) await userEvent.type(name(), typed)
}

const answer = async (saved?: Values) => {
  await act(async () => finish(saved))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).toBeVisible())
}

describe('useStoredForm', () => {
  test('shows what the server made of the values after saving', async () => {
    await typeWhileSaving('')
    await answer({ name: 'Chair A', place: 'Garching' })
    expect(name()).toHaveValue('Chair A')
    expect(screen.queryByText('Not saved')).not.toBeInTheDocument()
  })

  test('keeps what was typed while the form was saved', async () => {
    await typeWhileSaving('and B')
    await answer({ name: 'Chair A', place: 'Munich' })
    expect(name()).toHaveValue('Chair A and B')
    // The other field was not touched, so it shows what is stored
    expect(place()).toHaveValue('Munich')
    expect(screen.getByText('Not saved')).toBeVisible()
  })

  test.each([
    ['worked', { name: 'Chair A', place: 'Garching' }],
    ['failed', undefined],
  ])('takes over other stored values after saving %s', async (_, saved) => {
    await typeWhileSaving('and B')
    await answer(saved)
    await userEvent.click(screen.getByRole('button', { name: 'Change stored values' }))
    expect(name()).toHaveValue('Other')
    expect(place()).toHaveValue('Munich')
  })
})
