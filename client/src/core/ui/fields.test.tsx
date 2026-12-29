import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { render, screen, userEvent, waitFor } from '@/../test/render'
import { CheckboxField } from './CheckboxField'
import { DateField } from './DateField'
import { Modal, ModalBody } from './Modal'
import { MultiSelectField } from './MultiSelectField'
import { NumberField } from './NumberField'
import { SearchSelectField } from './SearchSelectField'
import { SelectField } from './SelectField'
import { TextareaField } from './TextareaField'
import { TextField } from './TextField'

const onSubmit = vi.fn()

const Dates = (props: { min?: Date; max?: Date }) => {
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
})

describe('DateField in a form with its own messages', () => {
  it('shows the message of the form instead of the hint', () => {
    render(
      <DateField
        label='Start'
        hint='First day'
        required
        error='Choose a start date.'
        value={null}
        onChange={vi.fn()}
      />,
    )
    expect(screen.getByLabelText(/^Start/)).toHaveAccessibleDescription('Choose a start date.')
    expect(screen.getByLabelText(/^Start/)).toHaveAttribute('aria-invalid', 'true')
  })

  it('can be disabled and says when it is left', async () => {
    const onBlur = vi.fn()
    const field = (disabled: boolean) => (
      <DateField
        label='Start'
        disabled={disabled}
        value={null}
        onChange={vi.fn()}
        onBlur={onBlur}
      />
    )
    const { rerender } = render(field(false))
    await userEvent.click(screen.getByLabelText('Start'))
    await userEvent.tab()
    await waitFor(() => expect(onBlur).toHaveBeenCalled())
    rerender(field(true))
    expect(screen.getByLabelText('Start')).toBeDisabled()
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

describe('TextField and TextareaField', () => {
  it('starts with the height of its lines, although it fits its text', () => {
    render(<TextareaField label='Description' rows={2} value='' onChange={vi.fn()} />)

    expect(screen.getByLabelText('Description')).toHaveStyle({ '--rows': '2' })
  })

  it.each([
    ['one line', TextField],
    ['several lines', TextareaField],
  ])('reports text, shows its hint and then its message: %s', async (_, Component) => {
    const onChange = vi.fn()
    const onBlur = vi.fn()
    const props = {
      label: 'Title',
      hint: 'In English',
      value: '',
      onChange,
      onBlur,
      required: true,
    }
    const { rerender } = render(<Component {...props} />)
    const field = screen.getByRole('textbox', { name: /^Title/ })
    expect(field).toHaveAccessibleDescription('In English')
    expect(field).toBeRequired()

    await userEvent.type(field, 'A')
    await userEvent.tab()
    expect(onChange).toHaveBeenCalledWith('A')
    expect(onBlur).toHaveBeenCalledTimes(1)

    rerender(<Component {...props} error='Enter a title.' />)
    expect(field).toBeInvalid()
    expect(field).toHaveAccessibleDescription('Enter a title.')
  })

  it('does not stop the form by itself, so that all messages are shown at once', async () => {
    onSubmit.mockClear()
    render(
      <form
        onSubmit={(e) => {
          e.preventDefault()
          onSubmit()
        }}
      >
        <TextField label='Title' required value='' onChange={vi.fn()} />
        <button type='submit'>Save</button>
      </form>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSubmit).toHaveBeenCalled()
  })
})

describe('NumberField', () => {
  it('reports numbers and an empty field', async () => {
    const onChange = vi.fn()
    const Weight = () => {
      const [value, setValue] = useState<number | null>(3)
      return (
        <NumberField
          label='Weeks'
          min={0}
          max={52}
          value={value}
          onChange={(next) => {
            onChange(next)
            setValue(next)
          }}
        />
      )
    }
    render(<Weight />)
    const field = screen.getByLabelText('Weeks')
    await userEvent.clear(field)
    await userEvent.tab()
    expect(onChange).toHaveBeenLastCalledWith(null)
    await userEvent.type(field, '12')
    await userEvent.tab()
    expect(onChange).toHaveBeenLastCalledWith(12)
  })
})

const types = [
  { value: 'BACHELOR', label: 'Bachelor Thesis' },
  { value: 'MASTER', label: 'Master Thesis' },
]

describe('SelectField without a value', () => {
  it('says what to choose and why the form was not sent', () => {
    render(
      <SelectField
        label='Type'
        required
        placeholder='Choose a type'
        options={types}
        value={null}
        onChange={vi.fn()}
        error='Choose a type of thesis.'
      />,
    )
    const field = screen.getByRole('combobox', { name: /^Type/ })
    expect(field).toHaveTextContent('Choose a type')
    expect(field).toHaveAttribute('aria-invalid', 'true')
    expect(field).toHaveAccessibleDescription('Choose a type of thesis.')
  })
})

describe('SearchSelectField', () => {
  it('finds an option by its text and can be emptied', async () => {
    const onChange = vi.fn()
    const { rerender } = render(
      <SearchSelectField label='Type' options={types} value={null} onChange={onChange} />,
    )
    await userEvent.type(screen.getByRole('combobox', { name: 'Type' }), 'mast')
    expect(await screen.findAllByRole('option')).toHaveLength(1)
    await userEvent.click(screen.getByRole('option', { name: 'Master Thesis' }))
    expect(onChange).toHaveBeenCalledWith('MASTER')

    rerender(<SearchSelectField label='Type' options={types} value='MASTER' onChange={onChange} />)
    expect(screen.getByRole('combobox', { name: 'Type' })).toHaveValue('Master Thesis')
    await userEvent.click(screen.getByRole('button', { name: 'Clear selection' }))
    expect(onChange).toHaveBeenLastCalledWith(null)
  })

  it('never shows the value itself, such as an ID whose options are still loading', async () => {
    const onChange = vi.fn()
    const field = (options: typeof types) => (
      <>
        <SearchSelectField label='Type' options={options} value='MASTER' onChange={onChange} />
        <button type='button'>Next</button>
      </>
    )
    const { rerender } = render(field([]))
    const input = screen.getByRole('combobox', { name: 'Type' })
    expect(input).toHaveValue('')

    // Typing something and leaving does not take the value away
    await userEvent.type(input, 'x')
    await userEvent.tab()
    await waitFor(() => expect(input).toHaveValue(''))
    expect(onChange).not.toHaveBeenCalled()

    rerender(field(types))
    expect(screen.getByRole('combobox', { name: 'Type' })).toHaveValue('Master Thesis')
  })

  it('cannot be emptied when a choice is required', () => {
    render(
      <SearchSelectField label='Type' required options={types} value='MASTER' onChange={vi.fn()} />,
    )
    expect(screen.queryByRole('button', { name: 'Clear selection' })).toBeNull()
  })
})

describe('MultiSelectField', () => {
  const Types = () => {
    const [value, setValue] = useState<string[]>(['BACHELOR'])
    return (
      <MultiSelectField
        label='Types'
        placeholder='Choose types'
        options={types}
        value={value}
        onChange={(next) => {
          onSubmit(next)
          setValue(next)
        }}
      />
    )
  }

  it('adds and removes options', async () => {
    onSubmit.mockClear()
    render(<Types />)
    await userEvent.type(screen.getByRole('combobox', { name: 'Types' }), 'mas')
    await userEvent.click(await screen.findByRole('option', { name: 'Master Thesis' }))
    expect(onSubmit).toHaveBeenLastCalledWith(['BACHELOR', 'MASTER'])
    await userEvent.click(screen.getByRole('button', { name: 'Remove Bachelor Thesis' }))
    expect(onSubmit).toHaveBeenLastCalledWith(['MASTER'])
  })

  it('keeps a choice that is not offered any more until it is removed', async () => {
    const onChange = vi.fn()
    render(
      <MultiSelectField
        label='Types'
        options={types}
        value={['SEMINAR', 'MASTER']}
        onChange={onChange}
      />,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Remove SEMINAR' }))
    expect(onChange).toHaveBeenCalledWith(['MASTER'])
  })
})

describe('Escape in a field with a list', () => {
  const options = [
    { value: 'a', label: 'Alpha' },
    { value: 'b', label: 'Beta' },
  ]

  it.each([
    [
      'SearchSelectField',
      (onChange: () => void) => (
        <SearchSelectField label='Letter' options={options} value='a' onChange={onChange} />
      ),
    ],
    [
      'MultiSelectField',
      (onChange: () => void) => (
        <MultiSelectField label='Letter' options={options} value={['a']} onChange={onChange} />
      ),
    ],
  ])('closes the list, then the dialog, and keeps the choice: %s', async (_, field) => {
    const onChange = vi.fn()
    const onClose = vi.fn()
    render(
      <Modal title='Letters' opened onClose={onClose}>
        <ModalBody>{field(onChange)}</ModalBody>
      </Modal>,
    )
    await userEvent.click(await screen.findByRole('combobox', { name: 'Letter' }))
    await screen.findByRole('listbox')
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument())
    expect(onClose).not.toHaveBeenCalled()
    await userEvent.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(onChange).not.toHaveBeenCalled()
  })
})

describe('CheckboxField', () => {
  it('says that it has to be ticked', () => {
    const { rerender } = render(
      <CheckboxField label='I agree' checked={false} onChange={vi.fn()} />,
    )
    expect(screen.getByRole('checkbox', { name: 'I agree' })).toBeValid()

    rerender(
      <CheckboxField
        label='I agree'
        checked={false}
        onChange={vi.fn()}
        required
        error='Agree first.'
      />,
    )
    const checkbox = screen.getByRole('checkbox', { name: /^I agree/ })
    expect(checkbox).toBeInvalid()
    expect(checkbox).toHaveAccessibleDescription('Agree first.')
  })
})
