import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { render, screen, userEvent } from '@/../test/render'
import { CheckboxField } from './CheckboxField'
import { DateField } from './DateField'
import { SelectField } from './SelectField'

const onSubmit = vi.fn()

const Dates = (props: { required?: boolean; min?: Date; max?: Date }) => {
  const [value, setValue] = useState<Date | null>(null)
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit(value)
      }}
    >
      <DateField label='Resume date' hint='Optional' value={value} onChange={setValue} {...props} />
      <button type='submit'>Save</button>
    </form>
  )
}

const submitWith = async (text: string) => {
  onSubmit.mockClear()
  await userEvent.clear(screen.getByLabelText(/^Resume date/))
  if (text) {
    await userEvent.type(screen.getByLabelText(/^Resume date/), text)
  }
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
}

describe('DateField', () => {
  it('reads ISO dates as the start of the day in the time zone of the user', async () => {
    render(<Dates />)
    expect(screen.getByLabelText('Resume date')).toHaveAccessibleDescription('Optional')
    await submitWith('2099-01-15')
    expect(onSubmit).toHaveBeenCalledWith(new Date(2099, 0, 15))
    await submitWith('')
    expect(onSubmit).toHaveBeenCalledWith(null)
  })

  it('does not submit text that is not a date', async () => {
    render(<Dates />)
    await submitWith('15.01.2099')
    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Resume date')).toBeInvalid()
  })

  it('does not submit typed dates outside of the range and says why', async () => {
    render(<Dates min={new Date(2099, 0, 10, 14, 30)} max={new Date(2099, 0, 20)} />)
    await submitWith('2099-01-09')
    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getByText('Choose 2099-01-10 or a later day.')).toBeVisible()
    await submitWith('2099-01-21')
    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getByText('Choose 2099-01-20 or an earlier day.')).toBeVisible()
    await submitWith('2099-01-10')
    expect(onSubmit).toHaveBeenCalledWith(new Date(2099, 0, 10))
  })

  it('does not submit a missing date that is required', async () => {
    render(<Dates required />)
    await submitWith('')
    expect(onSubmit).not.toHaveBeenCalled()
  })
})

describe('SelectField', () => {
  it('shows the label of the value and reports a new choice', async () => {
    const onChange = vi.fn()
    render(
      <SelectField
        label='Reason'
        options={[
          { value: 'FILLED', label: 'Topic was filled' },
          { value: 'OUTDATED', label: 'Topic is outdated' },
        ]}
        value='FILLED'
        onChange={onChange}
      />,
    )
    const field = screen.getByRole('combobox', { name: 'Reason' })
    expect(field).toHaveTextContent('Topic was filled')
    await userEvent.click(field)
    await userEvent.click(await screen.findByRole('option', { name: 'Topic is outdated' }))
    expect(onChange).toHaveBeenCalledWith('OUTDATED')
  })
})

describe('CheckboxField', () => {
  it('is toggled through its label', async () => {
    const onChange = vi.fn()
    render(<CheckboxField label='Notify students' checked onChange={onChange} />)
    expect(screen.getByRole('checkbox', { name: 'Notify students' })).toBeChecked()
    await userEvent.click(screen.getByText('Notify students'))
    expect(onChange).toHaveBeenCalledWith(false)
  })
})
