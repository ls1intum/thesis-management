import { useState } from 'react'
import { beforeEach, expect, test, vi } from 'vitest'
import { render, screen, userEvent, waitFor } from '@/../test/render'
import SaveBar from '@/core/components/SaveBar/SaveBar'
import { ThesisContext } from '@/thesis/providers/ThesisProvider/context'
import type { IThesis } from '@/thesis/requests/responses/thesis'
import ThesisConfigSection from './ThesisConfigSection'

const request = vi.hoisted(() => vi.fn())
vi.mock('@/core/requests/request', () => ({
  doRequest: (url: string, options: { method: string; data?: unknown }, callback?: unknown) =>
    callback ? () => undefined : request(`${options.method} ${url}`, options.data),
}))
vi.mock('@/core/hooks/authentication', () => ({ useHasGroupAccess: () => false }))
vi.mock('@/core/organization/hooks/useOrganization', () => ({
  useOrganization: () => ({
    studyPrograms: [
      { id: 'cs', name: 'Computer Science' },
      { id: 'mgt', name: 'Management' },
    ],
  }),
}))
vi.mock('@/core/utils/notification', () => ({
  showSimpleError: vi.fn(),
  showSimpleSuccess: vi.fn(),
}))

const person = (firstName: string) => ({
  userId: firstName,
  firstName,
  lastName: 'User',
  avatar: null,
})

const initialThesis = {
  thesisId: 't1',
  title: 'Compilers for everyone',
  type: 'MASTER',
  language: 'ENGLISH',
  visibility: 'PRIVATE',
  state: 'WRITING',
  states: [{ state: 'WRITING', startedAt: '2026-01-01T10:00:00Z' }],
  studyProgram: { id: 'cs', name: 'Computer Science' },
  metadata: { credits: { Ada: 30 }, titles: {} },
  researchGroup: { id: 'g1', name: 'Compilers' },
  students: [person('Ada'), person('Alan')],
  supervisors: [person('Grace')],
  examiners: [person('Barbara')],
} as unknown as IThesis

const access = { student: true, supervisor: true, examiner: true, configuration: true }

const Page = ({
  thesis: loaded = initialThesis,
  isGroupAdmin = false,
}: {
  thesis?: IThesis
  isGroupAdmin?: boolean
}) => {
  const [thesis, updateThesis] = useState(loaded)
  return (
    <ThesisContext
      value={{ thesis, updateThesis, access: { ...access, supervisor: !isGroupAdmin } }}
    >
      <ThesisConfigSection />
      <SaveBar />
    </ThesisContext>
  )
}

const CREDITS = 'PUT /v2/theses/t1/credits'
const STUDY_PROGRAM = 'PUT /v2/theses/t1/study-program'
const THESIS = 'PUT /v2/theses/t1'

const field = (name: string) => screen.getByRole('textbox', { name })
const save = () => userEvent.click(screen.getByRole('button', { name: 'Save changes' }))
const bar = () => screen.queryByRole('region', { name: 'Unsaved changes' })
const requests = () => request.mock.calls.map(([name]) => name)

let stored: IThesis

const respond = (name: string, data: { credits: Record<string, number> }) => {
  if (name === CREDITS) {
    stored = { ...stored, metadata: { ...stored.metadata, credits: data.credits } }
  }
  return Promise.resolve({ ok: true, status: 200, data: { ...stored } })
}

beforeEach(() => {
  stored = initialThesis
  request.mockReset()
  request.mockImplementation(respond)
})

test('Credits are saved for all students at once, without the other fields', async () => {
  render(<Page />)
  expect(field('Credits for Ada User')).toHaveValue('30')
  await userEvent.clear(field('Credits for Ada User'))
  await userEvent.type(field('Credits for Alan User'), '15')
  await save()

  // The other fields can have been changed by somebody else in the meantime
  await waitFor(() => expect(requests()).toEqual([CREDITS]))
  // Without a number, there is no entry
  expect(request).toHaveBeenCalledWith(CREDITS, { credits: { Alan: 15 } })
  await waitFor(() => expect(bar()).not.toBeInTheDocument())
})

test('The study program is saved with the form, not when it is chosen', async () => {
  render(<Page />)
  await userEvent.click(screen.getByRole('combobox', { name: 'Study program' }))
  await userEvent.click(await screen.findByRole('option', { name: 'Management' }))
  expect(screen.getByText(/The new link is shown after saving/)).toBeVisible()
  expect(request).not.toHaveBeenCalled()
  await save()

  await waitFor(() => expect(requests()).toEqual([STUDY_PROGRAM]))
  expect(request).toHaveBeenCalledWith(STUDY_PROGRAM, { studyProgramId: 'mgt' })
})

test('There is no request for credits and a study program that did not change', async () => {
  render(<Page />)
  await userEvent.type(field('Title'), '!')
  await save()

  await waitFor(() => expect(requests()).toEqual([THESIS]))
})

test('Nothing that was typed is lost if only the credits can be saved', async () => {
  render(<Page />)
  await userEvent.type(field('Title'), '!')
  await userEvent.type(field('Credits for Alan User'), '15')
  request.mockImplementation((name: string, data: { credits: Record<string, number> }) =>
    name === THESIS ? Promise.resolve({ ok: false, status: 500 }) : respond(name, data),
  )
  await save()
  await waitFor(() => expect(requests()).toEqual([CREDITS, THESIS]))
  expect(field('Title')).toHaveValue('Compilers for everyone!')

  // Going back to the old credits is a change again, also without any other
  await userEvent.type(field('Title'), '{Backspace}')
  expect(bar()).not.toBeInTheDocument()
  await userEvent.clear(field('Credits for Alan User'))
  await save()
  await waitFor(() => expect(requests()).toEqual([CREDITS, THESIS, CREDITS]))
  expect(request).toHaveBeenCalledWith(CREDITS, { credits: { Ada: 30 } })
})

test('Credits can be saved although an old thesis has too many keywords', async () => {
  stored = { ...initialThesis, keywords: ['a', 'b', 'c'] }
  render(<Page thesis={stored} />)
  await userEvent.type(field('Credits for Alan User'), '15')
  await save()
  await waitFor(() => expect(requests()).toEqual([CREDITS]))

  // Everything else is sent together, so the server would refuse the keywords
  await userEvent.type(field('Title'), '!')
  await save()
  expect(await screen.findByText('Use at most 2 keywords')).toBeVisible()
  expect(requests()).toEqual([CREDITS])
})

test('Says at the field what is wrong with the credits', async () => {
  render(<Page />)
  await userEvent.type(field('Credits for Alan User'), '1.5')
  await save()
  expect(await screen.findByText('Enter a whole number, at least 1.')).toBeVisible()
  expect(request).not.toHaveBeenCalled()
})

test('Nothing is saved while a date cannot be read', async () => {
  render(<Page />)
  await userEvent.type(screen.getByLabelText('End date'), 'soon')
  await userEvent.type(field('Title'), '!')
  await save()
  expect(screen.getByLabelText('End date')).toBeInvalid()
  expect(request).not.toHaveBeenCalled()

  await userEvent.clear(screen.getByLabelText('End date'))
  await save()
  await waitFor(() => expect(requests()).toEqual([THESIS]))
})

test('group admins without a role on the thesis can configure it, but not close it', () => {
  const { rerender } = render(<Page isGroupAdmin />)
  expect(field('Title')).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Close thesis' })).not.toBeInTheDocument()

  rerender(<Page />)
  expect(screen.getByRole('button', { name: 'Close thesis' })).toBeVisible()
})
