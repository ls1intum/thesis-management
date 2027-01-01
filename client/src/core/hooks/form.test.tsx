import { afterEach, describe, expect, test, vi } from 'vitest'
import { act, render, renderHook, screen, userEvent, waitFor } from '@/../test/render'
import { useForm } from '@/core/hooks/form'

interface IValues {
  title: string
  location: string
  streamUrl: string
}

const initialValues: IValues = { title: '', location: '', streamUrl: '' }

const validate = (values: IValues) => ({
  title: values.title.trim() ? undefined : 'Enter a title.',
  location: values.location || values.streamUrl ? undefined : 'Enter a location or a stream.',
})

const Field = (props: {
  label: string
  value: string
  onChange: (value: string) => void
  onBlur: () => void
  error: string | undefined
}) => (
  <label>
    {props.label}
    <input
      value={props.value}
      onChange={(event) => props.onChange(event.target.value)}
      onBlur={props.onBlur}
      aria-invalid={props.error ? true : undefined}
    />
    {props.error && <em>{props.error}</em>}
  </label>
)

const Example = ({ onSave }: { onSave: (values: IValues) => unknown }) => {
  const form = useForm({ initialValues, validate })
  return (
    <form onSubmit={(event) => void form.onSubmit(onSave)(event)}>
      <Field label='Title' {...form.field('title')} />
      <Field label='Location' {...form.field('location')} />
      <Field label='Stream' {...form.field('streamUrl')} />
      <button type='button' onClick={() => form.reset({ ...initialValues, title: 'Loaded' })}>
        Load
      </button>
      <button type='submit'>{form.submitting ? 'Saving' : 'Save'}</button>
      {form.isDirty && <p>Unsaved changes</p>}
    </form>
  )
}

const save = () => userEvent.click(screen.getByRole('button', { name: 'Save' }))

afterEach(() => vi.restoreAllMocks())

describe('useForm', () => {
  test('stays quiet about fields that were only passed', async () => {
    render(<Example onSave={vi.fn()} />)
    await userEvent.click(screen.getByLabelText('Title'))
    await userEvent.tab()
    expect(screen.queryByText('Enter a title.')).toBeNull()
  })

  test('complains when a changed field is left and stops as soon as it is right', async () => {
    render(<Example onSave={vi.fn()} />)
    await userEvent.type(screen.getByLabelText('Title'), '  ')
    expect(screen.queryByText('Enter a title.')).toBeNull()
    await userEvent.tab()
    expect(screen.getByText('Enter a title.')).toBeVisible()
    await userEvent.type(screen.getByLabelText(/^Title/), 'Tests')
    expect(screen.queryByText('Enter a title.')).toBeNull()
  })

  test('shows what is missing instead of submitting and moves to the first problem', async () => {
    const onSave = vi.fn()
    render(<Example onSave={onSave} />)
    await userEvent.type(screen.getByLabelText('Title'), 'Tests')
    await save()
    expect(onSave).not.toHaveBeenCalled()
    expect(screen.getByText('Enter a location or a stream.')).toBeVisible()
    await waitFor(() => expect(screen.getByLabelText(/^Location/)).toHaveFocus())

    await userEvent.click(screen.getByLabelText('Stream'))
    await save()
    await waitFor(() => expect(screen.getByLabelText(/^Location/)).toHaveFocus())
  })

  test('checks fields that depend on each other', async () => {
    const onSave = vi.fn()
    render(<Example onSave={onSave} />)
    await save()
    await userEvent.type(screen.getByLabelText(/^Title/), 'Tests')
    await userEvent.type(screen.getByLabelText('Stream'), 'https://tum.live')
    expect(screen.queryByText('Enter a location or a stream.')).toBeNull()
    await save()
    expect(onSave).toHaveBeenCalledWith({
      title: 'Tests',
      location: '',
      streamUrl: 'https://tum.live',
    })
  })

  test('is submitted once, even when the button is pressed twice', async () => {
    let finish = () => {}
    const onSave = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)))
    render(<Example onSave={onSave} />)
    await userEvent.click(screen.getByRole('button', { name: 'Load' }))
    await userEvent.type(screen.getByLabelText('Location'), 'Garching')
    await save()
    await userEvent.click(screen.getByRole('button', { name: 'Saving' }))
    expect(onSave).toHaveBeenCalledTimes(1)
    act(() => finish())
    expect(await screen.findByRole('button', { name: 'Save' })).toBeInTheDocument()
    await save()
    expect(onSave).toHaveBeenCalledTimes(2)
  })

  test('starts anew with other values', async () => {
    render(<Example onSave={vi.fn()} />)
    await save()
    expect(screen.getByText('Enter a title.')).toBeVisible()
    await userEvent.type(screen.getByLabelText('Stream'), 'x')
    expect(screen.getByText('Unsaved changes')).toBeVisible()

    await userEvent.click(screen.getByRole('button', { name: 'Load' }))
    expect(screen.getByLabelText('Title')).toHaveValue('Loaded')
    expect(screen.getByLabelText('Stream')).toHaveValue('')
    expect(screen.queryByText('Enter a location or a stream.')).toBeNull()
    expect(screen.queryByText('Unsaved changes')).toBeNull()
  })

  test('has functions that can be used in effects', () => {
    const { result, rerender } = renderHook(() => useForm({ initialValues }))
    const { reset, setValue, setValues } = result.current
    act(() => setValues({ title: 'A', location: 'B' }))
    act(() => setValue('streamUrl', 'C'))
    rerender()
    expect(result.current.values).toEqual({ title: 'A', location: 'B', streamUrl: 'C' })
    expect(result.current.reset).toBe(reset)
    expect(result.current.setValue).toBe(setValue)
    expect(result.current.setValues).toBe(setValues)
  })

  test('notices changes of dates, lists and files', () => {
    const file = new File(['a'], 'cv.pdf')
    const { result } = renderHook(() =>
      useForm<{ date: Date | null; ids: string[]; cv: File | undefined }>({
        initialValues: { date: new Date(2099, 0, 1), ids: ['a'], cv: undefined },
      }),
    )
    act(() => result.current.setValues({ date: new Date(2099, 0, 1), ids: ['a'] }))
    expect(result.current.isDirty).toBe(false)
    act(() => result.current.setValue('cv', file))
    expect(result.current.isDirty).toBe(true)
    act(() => result.current.reset())
    act(() => result.current.setValue('ids', ['a', 'b']))
    expect(result.current.isDirty).toBe(true)
  })
})
