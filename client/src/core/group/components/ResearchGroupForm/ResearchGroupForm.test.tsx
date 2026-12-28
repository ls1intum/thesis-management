import type { ComponentProps } from 'react'
import { describe, expect, test, vi, beforeEach } from 'vitest'
import { render, screen, userEvent } from '@/../test/render'
import SaveBar from '@/core/components/SaveBar/SaveBar'
import ResearchGroupForm from '@/core/group/components/ResearchGroupForm/ResearchGroupForm'
import type { IResearchGroup } from '@/core/group/requests/responses/researchGroup'

// Behavioral test for issue #521.
//
// The form must:
//   - Offer to save and to discard only while there are edits
//   - Restore the original values when "Discard" is clicked
//   - Submit the current values via the onSubmit prop

// The form loads the schools and searches for people. Neither matters here.
vi.mock('@/core/requests/request', () => ({
  doRequest: vi.fn().mockReturnValue(() => undefined),
}))

const initial: Partial<IResearchGroup> = {
  name: 'Intelligent Systems',
  abbreviation: 'IS',
  campus: 'Garching',
  description: 'Original description',
  websiteUrl: 'https://example.com',
  head: {
    userId: 'u1',
    firstName: 'Ada',
    lastName: 'Lovelace',
    avatar: null,
  },
}

const Page = (props: ComponentProps<typeof ResearchGroupForm>) => (
  <>
    <ResearchGroupForm {...props} />
    <SaveBar />
  </>
)

const renderForm = (onSubmit: (values: unknown) => void = () => undefined) =>
  render(
    <Page
      group={initial}
      onSubmit={async (values) => {
        onSubmit(values)
        return undefined
      }}
    />,
  )

const saveButton = () => screen.queryByRole('button', { name: 'Save changes' })
const save = () => userEvent.click(screen.getByRole('button', { name: 'Save changes' }))
const discard = () => userEvent.click(screen.getByRole('button', { name: 'Discard' }))

describe('ResearchGroupForm — issue #521 (discardable form)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  test('offers to save only while there are changes', async () => {
    const user = userEvent.setup()
    renderForm()
    expect(saveButton()).not.toBeInTheDocument()

    const description = screen.getByLabelText(/description/i)
    await user.type(description, '!')
    expect(saveButton()).toBeEnabled()

    await user.type(description, '{Backspace}')
    expect(saveButton()).not.toBeInTheDocument()
  })

  test('clicking Discard restores the original values', async () => {
    const user = userEvent.setup()
    renderForm()

    const description = screen.getByLabelText(/description/i)
    await user.clear(description)
    await user.type(description, 'A different description')
    expect(description).toHaveValue('A different description')

    // The name of the head has to come back as well
    const headInput = screen.getByRole('combobox', { name: /group head/i })
    expect(headInput).toHaveValue('Ada Lovelace')
    await user.clear(headInput)
    await user.type(headInput, 'Someone Else')
    expect(headInput).toHaveValue('Someone Else')
    // The open list hides the buttons from screen readers
    await user.keyboard('{Escape}')

    await discard()

    expect(description).toHaveValue('Original description')
    expect(screen.getByRole('combobox', { name: /group head/i })).toHaveValue('Ada Lovelace')
    expect(saveButton()).not.toBeInTheDocument()
  })

  test('Discard clears stale validation errors', async () => {
    const user = userEvent.setup()
    renderForm()

    const name = screen.getByRole('textbox', { name: 'Name' })
    await user.clear(name)
    await user.type(name, 'a')
    await save()
    expect(await screen.findByText(/enter a name/i)).toBeInTheDocument()

    await discard()

    // Error message must be gone and the original valid value restored.
    expect(screen.queryByText(/enter a name/i)).not.toBeInTheDocument()
    expect(name).toHaveValue('Intelligent Systems')
  })

  test('Submit invokes onSubmit with the current form values', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    renderForm(onSubmit)

    const description = screen.getByLabelText(/description/i)
    await user.clear(description)
    await user.type(description, 'New description')

    await save()

    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      name: 'Intelligent Systems',
      abbreviation: 'IS',
      description: 'New description',
      // The server keeps the head when it gets no username
      headUsername: '',
    })
  })

  test('a group without a head cannot be saved', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    renderForm(onSubmit)

    const headInput = screen.getByRole('combobox', { name: /group head/i })
    await user.clear(headInput)
    await save()

    expect(await screen.findByText(/choose the head of the group/i)).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()

    // Discard restores the current head and clears the error.
    await discard()

    expect(headInput).toHaveValue('Ada Lovelace')
    expect(screen.queryByText(/choose the head of the group/i)).not.toBeInTheDocument()
    expect(saveButton()).not.toBeInTheDocument()
  })

  test('resyncs form state and head label when the parent hands over new group data', async () => {
    const user = userEvent.setup()
    const { rerender } = renderForm()

    // User types a description change, then the "save" round-trip happens
    // out-of-band and the parent re-renders us with the server response —
    // including a new head. The form should settle pristine on the fresh
    // data, not stay stuck at "dirty" with the user's old typed values.
    const description = screen.getByLabelText(/description/i)
    await user.clear(description)
    await user.type(description, 'Halfway edit')
    expect(saveButton()).toBeEnabled()

    const updated: Partial<IResearchGroup> = {
      ...initial,
      id: 'rg-1',
      description: 'Server-persisted description',
      head: {
        userId: 'u2',
        firstName: 'Grace',
        lastName: 'Hopper',
        avatar: null,
      },
    }

    rerender(<Page group={updated} onSubmit={vi.fn()} />)

    // Description input reflects the server value, head label follows the new
    // head, and there is nothing to save any more.
    expect(screen.getByLabelText(/description/i)).toHaveValue('Server-persisted description')
    expect(screen.getByRole('combobox', { name: /group head/i })).toHaveValue('Grace Hopper')
    expect(saveButton()).not.toBeInTheDocument()
  })
})
