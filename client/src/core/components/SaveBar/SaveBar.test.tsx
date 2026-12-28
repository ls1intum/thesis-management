import { createMemoryRouter, Link, Outlet, RouterProvider } from 'react-router'
import { beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { render, screen, userEvent, waitFor } from '@/../test/render'
import { useForm } from '@/core/hooks/form'
import { useSaveBar } from '@/core/hooks/save-bar'
import { TextField } from '@/core/ui/TextField'
import SaveBar from './SaveBar'
import UnsavedChangesGuard from './UnsavedChangesGuard'

const onSave = vi.fn()

const Form = ({ label }: { label: string }) => {
  const form = useForm({
    initialValues: { text: '' },
    validate: ({ text }) => ({ text: text === 'wrong' ? 'Enter something else' : undefined }),
  })
  const formProps = useSaveBar(form, async ({ text }) => {
    await onSave(label, text)
    form.reset({ text })
  })
  return (
    <form {...formProps}>
      <TextField label={label} {...form.field('text')} />
    </form>
  )
}

const open = () => {
  const router = createMemoryRouter(
    [
      {
        element: (
          <>
            <UnsavedChangesGuard />
            <Link to='/other'>Other page</Link>
            <Outlet />
            <SaveBar />
          </>
        ),
        children: [
          {
            path: '/form',
            element: (
              <>
                <Form label='First' />
                <Form label='Second' />
              </>
            ),
          },
          { path: '/other', element: <h1>Other</h1> },
        ],
      },
    ],
    { initialEntries: ['/form'] },
  )
  render(<RouterProvider router={router} />)
}

const field = (name: string) => screen.getByRole('textbox', { name })
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }))
const leave = () => userEvent.click(screen.getByRole('link', { name: 'Other page' }))
const bar = () => screen.queryByRole('region', { name: 'Unsaved changes' })
const browserAsks = () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }))

beforeAll(() => {
  // jsdom cannot animate
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
})

beforeEach(() => {
  onSave.mockReset()
})

test('A page without changes has no bar and is left at once', async () => {
  open()
  expect(bar()).not.toBeInTheDocument()
  expect(browserAsks()).toBe(false)

  await leave()
  expect(await screen.findByRole('heading', { name: 'Other' })).toBeVisible()
})

test('Whoever wants to leave has to save or discard the changes first', async () => {
  open()
  await userEvent.type(field('First'), 'text')
  expect(screen.getByRole('status')).toHaveTextContent('You have unsaved changes.')
  expect(browserAsks()).toBe(true)

  await leave()
  expect(field('First')).toHaveValue('text')
  await waitFor(() =>
    expect(screen.getByRole('status')).toHaveTextContent('Save or discard your changes first.'),
  )

  await press('Discard')
  expect(field('First')).toHaveValue('')
  expect(bar()).not.toBeInTheDocument()

  await leave()
  expect(await screen.findByRole('heading', { name: 'Other' })).toBeVisible()
  expect(browserAsks()).toBe(false)
})

test('All forms of a page are saved one after the other', async () => {
  let finish = () => undefined as void
  onSave.mockImplementation(() => new Promise<void>((resolve) => (finish = resolve)))
  open()
  await userEvent.type(field('First'), 'a')
  await userEvent.type(field('Second'), 'b')

  await press('Save changes')
  expect(onSave.mock.calls).toEqual([['Second', 'b']])
  expect(screen.getByRole('button', { name: 'Discard' })).toBeDisabled()

  finish()
  await waitFor(() =>
    expect(onSave.mock.calls).toEqual([
      ['Second', 'b'],
      ['First', 'a'],
    ]),
  )
  finish()
  await waitFor(() => expect(bar()).not.toBeInTheDocument())
})

test('Nothing is saved while a form has a mistake, which is shown', async () => {
  open()
  await userEvent.type(field('First'), 'a')
  await userEvent.type(field('Second'), 'wrong')

  await press('Save changes')
  expect(await screen.findByText('Enter something else')).toBeVisible()
  expect(field('Second')).toHaveFocus()
  expect(onSave).not.toHaveBeenCalled()
})
